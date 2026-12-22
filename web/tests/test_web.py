import os
import re
import socket
import sys
import tempfile
import threading
import time
from pathlib import Path
from urllib.parse import unquote

import httpx
import pytest
import uvicorn

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent)]


def _port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


IDP, WEB, API = (f"http://localhost:{_port()}" for _ in range(3))
os.environ.update(API_URL=API, FAKE_ISSUER=IDP, OIDC_ISSUER=IDP, BASE_URL=WEB, OIDC_CLIENT_ID="aurora", OIDC_CLIENT_SECRET="",
                  ADMIN_GROUP="aurora_admins", DATA_DIR=tempfile.mkdtemp())

import fake_backend  # noqa: E402
import fake_pocketid  # noqa: E402
from app import db, main  # noqa: E402

H = {"X-Aurora-Request": "1"}


@pytest.fixture(scope="session", autouse=True)
def servers():
    for app, url in ((fake_pocketid.app, IDP), (fake_backend.app, API), (main.app, WEB)):
        server = uvicorn.Server(uvicorn.Config(app, host="localhost", port=int(url.rsplit(":", 1)[1]), log_level="error"))
        threading.Thread(target=server.run, daemon=True).start()
        while not server.started:
            time.sleep(0.02)


@pytest.fixture(autouse=True)
def clean():
    fake_pocketid.state.update(user="admin", tamper=None, secret=None)
    with db.connect() as c:
        for t in ("sessions", "users", "logins", "audit", "settings"):
            c.execute(f"DELETE FROM {t}")
        db.save(c, "oidc_client_id", "aurora")  # gilt als eingerichtet


def client(who=None):
    c = httpx.Client(base_url=WEB, follow_redirects=True)
    if who:
        fake_pocketid.state["user"] = who
        assert c.get("/auth/login").status_code == 200
        assert c.get("/auth/me").json()["authenticated"]
    return c


def test_pages_need_login_and_admin_is_never_public():
    c = client()
    assert c.get("/notebook").url.path == "/login"
    assert c.get("/admin").url.path == "/login"
    for path in ("overview", "users", "sessions", "audit", "settings", "provider"):
        assert c.get(f"/admin/api/{path}").status_code == 401
    assert c.get("/healthz").json() == {"status": "ok"}


def test_admin_login_and_return_target():
    c = client()
    assert c.get("/auth/login?next=/admin").url.path == "/admin"
    assert c.get("/auth/me").json()["is_admin"] is True
    assert c.get("/admin/api/overview").json()["system"]["issuer_ok"] is True


def test_normal_user_sees_frontend_but_no_admin():
    c = client("user")
    assert c.get("/sql").status_code == 200
    assert c.get("/admin").status_code == 403
    assert c.get("/admin/api/users").status_code == 403
    assert c.put("/admin/api/settings", headers=H, json={"public_access": True, "session_hours": 1, "audit_days": 90, "provider_name": "PocketID"}).status_code == 403


def test_losing_the_group_removes_admin_on_next_login(monkeypatch):
    client("admin")
    monkeypatch.setitem(fake_pocketid.USERS["admin"], "groups", [])
    assert client("admin").get("/admin").status_code == 403


@pytest.mark.parametrize("target", ["https://evil.test", "//evil.test", "/\\evil.test", "/unknown", "//notebook"])
def test_no_open_redirect(target):
    assert main._safe_next(target) == main.HOME


@pytest.mark.parametrize("tamper", [{"nonce": "x"}, {"aud": "other"}, {"iss": "https://evil.test"}, {"exp": 1}, {"sub": "u-user"}])
def test_bad_id_tokens_are_rejected(tamper):
    fake_pocketid.state["tamper"] = tamper
    c = client()
    assert c.get("/auth/login").url.params["error"] == "provider"
    assert not c.get("/auth/me").json()["authenticated"]


def test_callback_is_bound_to_browser():
    victim, attacker = client(), httpx.Client(base_url=WEB)
    to_idp = attacker.get("/auth/login").headers["location"]
    callback = attacker.get(to_idp).headers["location"]
    assert victim.get(callback).url.params["error"] == "state"


def test_block_ends_sessions_and_prevents_login():
    user, admin = client("user"), client("admin")
    assert admin.post("/admin/api/users/u-user/block", json={"blocked": True}).status_code == 403  # ohne CSRF-Header
    assert admin.post("/admin/api/users/u-user/block", headers={**H, "Origin": "https://evil.test"},
                      json={"blocked": True}).status_code == 403
    assert admin.post("/admin/api/users/u-user/block", headers=H, json={"blocked": True}).status_code == 200
    assert not user.get("/auth/me").json()["authenticated"]
    fake_pocketid.state["user"] = "user"
    assert user.get("/auth/login").url.params["error"] == "blocked"
    assert admin.post("/admin/api/users/u-admin/block", headers=H, json={"blocked": True}).status_code == 400


def test_public_access_opens_pages_only():
    admin, guest = client("admin"), client()
    assert admin.put("/admin/api/settings", headers=H, json={"public_access": True, "session_hours": 2, "audit_days": 90, "provider_name": "PocketID"}).status_code == 200
    assert guest.get("/notebook").url.path == "/notebook"
    assert guest.get("/admin").url.path == "/login"
    assert guest.get("/admin/api/users").status_code == 401
    assert admin.put("/admin/api/settings", headers=H, json={"public_access": True, "session_hours": 0, "audit_days": 90, "provider_name": "PocketID"}).status_code == 422


def test_end_session_and_logout():
    user, admin = client("user"), client("admin")
    sid = next(s["id"] for s in admin.get("/admin/api/sessions").json() if not s["is_current"])
    assert admin.delete(f"/admin/api/sessions/{sid}", headers=H).status_code == 200
    assert not user.get("/auth/me").json()["authenticated"]
    token = admin.cookies["aurora_session"]
    assert admin.post("/auth/logout", headers=H).status_code == 200
    assert not httpx.get(WEB + "/auth/me", cookies={"aurora_session": token}).json()["authenticated"]
    actions = {a["action"] for a in client("admin").get("/admin/api/audit").json()}
    assert {"login", "logout", "session_ended"} <= actions


def test_api_path_is_free_and_files_do_not_leak():
    c = client("admin")
    for path in ("/api", "/api/x", "/tasks.md", "/notebook.html", "/assets/../../web/app/main.py", "/ui/../admin.html"):
        assert c.get(path).status_code == 404


def test_server_knows_every_react_route():
    source = (main.config.ROOT / "src" / "App.jsx").read_text()
    routes = set(re.findall(r'path="/([\w-]+)"', source))
    assert routes == main.PAGES | {"admin"}


def test_bundle_needs_login():
    name = next(n for n in main.ASSETS if n.endswith(".js"))
    guest, user = client(), client("user")
    assert guest.get(f"/assets/{name}").status_code == 401
    ok = user.get(f"/assets/{name}")
    assert ok.status_code == 200 and "immutable" in ok.headers["cache-control"]
    for path in ("css/all.css", "css/frame.css", "fonts/schibsted-grotesk-latin-wght-normal.woff2"):
        assert guest.get(f"/ui/{path}").status_code == 200


def values(**changes):
    return {"issuer": IDP, "client_id": "aurora", "client_secret": "", "admin_group": "aurora_admins", **changes}


def setup_headers():
    main.new_setup_code()
    return {**H, "X-Setup-Code": main._setup_code}


def test_first_setup_with_private_client_then_closed():
    fake_pocketid.state["secret"] = "geheim"
    with db.connect() as conn:
        conn.execute("DELETE FROM settings")
    c, head = client(), setup_headers()
    assert c.get("/").url.path == "/setup"  # noch nichts eingerichtet
    assert c.get("/auth/login").url.params["error"] == "provider"
    for bad in ({**H}, {**H, "X-Setup-Code": ""}, {**H, "X-Setup-Code": "falsch"}):
        assert c.get("/setup/api/provider", headers=bad).status_code == 403
        assert c.put("/setup/api/provider", headers=bad, json=values(client_secret="geheim")).status_code == 403
    r = c.put("/setup/api/provider", headers=head, json=values(client_secret="falsch"))
    assert r.status_code == 400 and "Secret" in r.json()["detail"]
    assert c.put("/setup/api/provider", headers=head, json=values(client_secret="geheim")).status_code == 200

    # Ein normaler Nutzer schließt die Einrichtung nicht, der erste Admin schon.
    client("user")
    assert c.get("/setup/api/state").json() == {"open": True}
    admin = client("admin")
    assert admin.get("/setup/api/state").json() == {"open": False}
    assert c.put("/setup/api/provider", headers=head, json=values(client_secret="geheim")).status_code == 403
    assert "geheim" not in admin.get("/admin/api/provider").text + admin.get("/admin/api/audit").text
    assert admin.get("/admin/api/provider").json()["secret_set"] is True


def test_admin_changes_provider():
    user, admin = client("user"), client("admin")
    put = lambda **kw: admin.put("/admin/api/provider", headers=H, json=values(**kw))
    assert put().json() == {"changed": False}
    assert user.get("/auth/me").json()["authenticated"]
    assert user.put("/admin/api/provider", headers=H, json=values()).status_code == 403
    for bad in ({"client_id": "unbekannt"}, {"issuer": "http://intern.test"}, {"issuer": "http://localhost:1"}, {"admin_group": " "}):
        assert put(**bad).status_code == 400
    assert admin.get("/admin/api/provider").json()["client_id"] == "aurora"

    # Neue Gruppe: Admin bleibt drin, alle anderen melden sich neu an, die Einrichtung ist als Rettungsweg offen.
    assert put(admin_group="family").json() == {"changed": True}
    assert admin.get("/admin").status_code == 200
    assert not user.get("/auth/me").json()["authenticated"]
    assert admin.get("/setup/api/state").json() == {"open": True}
    assert client("user").get("/admin").status_code == 200
    assert admin.get("/setup/api/state").json() == {"open": False}


def test_new_issuer_needs_secret_again():
    fake_pocketid.state["secret"] = "geheim"
    c, head = client(), setup_headers()
    assert c.put("/setup/api/provider", headers=head, json=values(client_secret="geheim")).status_code == 200
    r = c.put("/setup/api/provider", headers=head, json=values(issuer="https://evil.test"))
    assert r.status_code == 400 and "neu ein" in r.json()["detail"]


def test_setup_mode_reopens_setup(monkeypatch):
    client("admin")
    assert client().get("/setup").url.path == "/login"
    monkeypatch.setattr(main.config, "SETUP_MODE", True)
    assert client().get("/setup").url.path == "/setup"


def test_provider_name_on_login_page_is_escaped():
    admin = client("admin")
    body = {"public_access": False, "session_hours": 12, "audit_days": 90}
    assert "Mit PocketID anmelden" in client().get("/login").text
    assert admin.put("/admin/api/settings", headers=H, json={**body, "provider_name": " WeiseID "}).status_code == 200
    page = client().get("/login").text
    assert "Mit WeiseID anmelden" in page and "{{" not in page and "PocketID" not in page
    admin.put("/admin/api/settings", headers=H, json={**body, "provider_name": '"><script>x</script>'})
    assert "<script>x" not in client().get("/login").text
    assert admin.put("/admin/api/settings", headers=H, json={**body, "provider_name": "  "}).status_code == 422


def test_logout_ends_provider_session_unless_switched_off():
    c = client("admin")
    url = c.post("/auth/logout", headers=H).json()["next"]
    assert url.startswith(f"{IDP}/end-session?") and "post_logout_redirect_uri" in url
    assert c.get(url).url == f"{WEB}/login"
    assert not c.get("/auth/me").json()["authenticated"]

    c = client("admin")
    body = {**c.get("/admin/api/settings").json(), "provider_logout": False}
    assert c.put("/admin/api/settings", headers=H, json=body).status_code == 200
    assert c.post("/auth/logout", headers=H).json() == {"next": "/login"}


def test_old_database_gets_new_column():
    with db.connect() as c:
        c.execute("ALTER TABLE sessions DROP COLUMN id_token")
    db.init()
    assert client("user").get("/auth/me").json()["authenticated"]


def test_backend_gets_the_real_user_only():
    guest, user, admin = client(), client("user"), client("admin")
    assert guest.get("/api/sql/tables").status_code == 401
    forged = {**H, "X-Aurora-User": "u-admin", "X-Aurora-Admin": "true"}
    r = user.post("/api/sql/query", headers=forged, json={"id": "1", "sql": "SELECT 1"}).json()
    assert (r["user"], r["admin"], r["path"], r["cookie"]) == ("u-user", "false", "api/sql/query", None)
    assert '"SELECT 1"' in r["body"]
    assert admin.get("/api/sql/tables").json()["admin"] == "true"
    assert admin.post("/api/sql/query", json={}).status_code == 403  # ohne CSRF-Header
    assert admin.delete("/api/sql/query/abc", headers=H).json()["method"] == "DELETE"


def test_files_reach_the_backend_with_the_name():
    guest, admin = client(), client("admin")
    assert guest.get("/api/files").status_code == guest.get("/api/files/1").status_code == 401
    assert guest.get("/api/ingest/connections").status_code == 401
    assert guest.patch("/api/files/1", headers=H, json={}).status_code == 401
    r = admin.post("/api/files", headers=H, json={"name": "q"}).json()
    assert (r["path"], unquote(r["name"])) == ("api/files", admin.get("/auth/me").json()["name"])
    assert r["name"].isascii()
    assert admin.patch("/api/files/1", headers=H, json={}).json()["method"] == "PATCH"
    assert admin.patch("/api/files/1", json={}).status_code == 403  # ohne CSRF-Header
    assert admin.put("/api/files/1/content", headers=H, content=b"abc").json()["body"] == "abc"


def test_upload_limit_and_download_header(monkeypatch):
    admin = client("admin")
    monkeypatch.setattr(main, "MAX_BODY", 10)
    assert admin.put("/api/files/1/content", headers=H, content=b"x" * 11).status_code == 413
    assert admin.get("/api/files/1/raw").headers["content-disposition"] == "attachment"
    assert "content-disposition" not in admin.get("/api/files").headers


def test_public_access_does_not_open_the_backend():
    admin = client("admin")
    body = {**admin.get("/admin/api/settings").json(), "public_access": True}
    assert admin.put("/admin/api/settings", headers=H, json=body).status_code == 200
    assert client().get("/api/sql/tables").status_code == 401


def test_backend_down(monkeypatch):
    monkeypatch.setattr(main.config, "API_URL", "http://localhost:1")
    r = client("admin").get("/api/sql/info")
    assert r.status_code == 502 and "Backend" in r.json()["detail"]
