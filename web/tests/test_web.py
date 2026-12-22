import os
import re
import socket
import sys
import tempfile
import threading
import time
from pathlib import Path

import httpx
import pytest
import uvicorn

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent)]


def _port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


IDP, WEB = (f"http://localhost:{_port()}" for _ in range(2))
os.environ.update(FAKE_ISSUER=IDP, OIDC_ISSUER=IDP, BASE_URL=WEB, OIDC_CLIENT_ID="aurora", OIDC_CLIENT_SECRET="",
                  ADMIN_GROUP="aurora_admins", DATA_DIR=tempfile.mkdtemp())

import fake_pocketid  # noqa: E402
from app import db, main  # noqa: E402

H = {"X-Aurora-Request": "1"}


@pytest.fixture(scope="session", autouse=True)
def servers():
    for app, url in ((fake_pocketid.app, IDP), (main.app, WEB)):
        server = uvicorn.Server(uvicorn.Config(app, host="localhost", port=int(url.rsplit(":", 1)[1]), log_level="error"))
        threading.Thread(target=server.run, daemon=True).start()
        while not server.started:
            time.sleep(0.02)


@pytest.fixture(autouse=True)
def clean():
    fake_pocketid.state.update(user="admin", tamper=None)
    with db.connect() as c:
        for t in ("sessions", "users", "logins", "audit", "settings"):
            c.execute(f"DELETE FROM {t}")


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
    for path in ("overview", "users", "sessions", "audit", "settings"):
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
    assert c.put("/admin/api/settings", headers=H, json={"public_access": True, "session_hours": 1}).status_code == 403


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
    assert admin.put("/admin/api/settings", headers=H, json={"public_access": True, "session_hours": 2}).status_code == 200
    assert guest.get("/notebook").url.path == "/notebook"
    assert guest.get("/admin").url.path == "/login"
    assert guest.get("/admin/api/users").status_code == 401
    assert admin.put("/admin/api/settings", headers=H, json={"public_access": True, "session_hours": 0}).status_code == 422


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
    assert routes == main.PAGES


def test_bundle_needs_login():
    name = next(n for n in main.ASSETS if n.endswith(".js"))
    guest, user = client(), client("user")
    assert guest.get(f"/assets/{name}").status_code == 401
    ok = user.get(f"/assets/{name}")
    assert ok.status_code == 200 and "immutable" in ok.headers["cache-control"]
    assert guest.get("/ui/base.css").status_code == 200


def test_confidential_client_sends_secret_and_pkce(monkeypatch):
    sent = {}
    real = main.oidc.httpx.post

    def spy(url, **kw):
        sent.update(kw["data"], auth=kw["auth"])
        kw["data"] = {**kw["data"], "client_id": "aurora"}  # der Ersatz-Provider liest nur das Formular
        return real(url, **{**kw, "auth": None})

    monkeypatch.setattr(main.config, "OIDC_CLIENT_SECRET", "geheim")
    monkeypatch.setattr(main.oidc.httpx, "post", spy)
    client("admin")
    assert sent["auth"]._auth_header == "Basic YXVyb3JhOmdlaGVpbQ=="
    assert sent["code_verifier"] and "client_id" not in sent
