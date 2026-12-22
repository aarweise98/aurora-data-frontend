"""Aurora Web: liefert das React-Frontend aus, meldet über PocketID an, stellt das Admin-Panel bereit.

Unter /api/sql, /api/files und /api/ingest reicht er angemeldete Anfragen an das Java-Backend im zweiten Container weiter.
"""
import hashlib
import html
import logging
import secrets
import time
from contextlib import asynccontextmanager
from urllib.parse import quote, urlsplit

import httpx
import jwt
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import config, db, oidc

log = logging.getLogger("uvicorn.error")
STARTED = time.time()
HOME = "/dashboard"
# Muss zu den Routen in src/App.jsx passen (ein Test vergleicht beide).
PAGES = {"dashboard", "notebook", "files", "ingest", "catalog", "sql", "pipeline", "compute", "cluster-config", "profile"}
ASSETS = {p.name for p in (config.FRONTEND_DIR / "assets").glob("*")}

STRICT_CSP = ("default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; "
              "frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
# Das React-Frontend setzt Inline-Styles, aber keine Inline-Skripte.
PAGE_CSP = ("default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
            "script-src 'self'; frame-ancestors 'none'; base-uri 'none'; "
            "form-action 'self'")


@asynccontextmanager
async def lifespan(_: FastAPI):
    db.init()
    if setup_open():
        new_setup_code()
    yield


app = FastAPI(title="Aurora Web", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def security_headers(request: Request, call_next):
    response = await call_next(request)
    path = request.url.path
    response.headers.setdefault("Content-Security-Policy",
                                PAGE_CSP if path.lstrip("/") in PAGES or path == "/admin" else STRICT_CSP)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("Referrer-Policy", "same-origin")
    # Dateinamen unter /assets enthalten einen Hash und ändern sich mit jedem Build.
    fresh = path.startswith("/assets/") and response.status_code == 200
    response.headers["Cache-Control"] = "private, max-age=31536000, immutable" if fresh else "no-store"
    return response


# ---------- Hilfen ----------

def _hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _ip(request: Request) -> str:
    return request.client.host if request.client else "-"


def _safe_next(target: str | None) -> str:
    """Nur bekannte interne Ziele, damit der Login kein offener Redirect wird."""
    path = (target or "").split("?")[0]
    return path if path == "/admin" or path.lstrip("/") in PAGES and path.count("/") == 1 else HOME


def _set_cookie(response, name: str, value: str, max_age: int) -> None:
    response.set_cookie(name, value, max_age=max_age, path="/", httponly=True,
                        secure=config.COOKIE_SECURE, samesite="lax")


def _drop_cookie(response, name: str) -> None:
    response.delete_cookie(name, path="/", httponly=True, secure=config.COOKIE_SECURE, samesite="lax")


def auth_page(name: str, title: str, status: int = 200, **values: str) -> HTMLResponse:
    """Login, Einrichtung und Sperrseite teilen sich den Rahmen aus shell.html."""
    page = (config.ADMIN_DIR / "shell.html").read_text(encoding="utf-8")
    page = page.replace("{{content}}", (config.ADMIN_DIR / f"{name}.html").read_text(encoding="utf-8"))
    for key, value in {"title": title, **values}.items():
        page = page.replace("{{" + key + "}}", html.escape(value))
    return HTMLResponse(page, status)


def current_user(request: Request) -> dict | None:
    token = request.cookies.get(config.SESSION_COOKIE)
    if not token:
        return None
    now = int(time.time())
    with db.connect() as c:
        row = c.execute(
            "SELECT s.id AS session_id, s.last_seen, s.id_token, u.* FROM sessions s JOIN users u ON u.sub = s.sub "
            "WHERE s.token_hash = ? AND s.expires > ? AND u.blocked = 0", (_hash(token), now)).fetchone()
        if row and now - row["last_seen"] > 60:
            c.execute("UPDATE sessions SET last_seen = ? WHERE id = ?", (now, row["session_id"]))
    return dict(row) if row else None


def require_admin(request: Request) -> dict:
    user = current_user(request)
    if not user:
        raise HTTPException(401, "Nicht angemeldet")
    if not user["is_admin"]:
        raise HTTPException(403, "Nur für Admins")
    return user


def same_origin(request: Request) -> None:
    """CSRF-Schutz für schreibende Aufrufe, zusätzlich zu SameSite=Lax."""
    origin = request.headers.get("origin")
    base = urlsplit(config.BASE_URL)
    if request.headers.get("x-aurora-request") != "1" or (
            origin and origin != f"{base.scheme}://{base.netloc}"):
        raise HTTPException(403, "Anfrage abgelehnt")


# ---------- Einrichtung ----------
# Offen, bis sich ein Admin mit den aktuellen PocketID-Werten angemeldet hat. Der Code steht nur im
# Container-Log, also dort, wo ausschließlich der Betreiber des Servers hinkommt.

_setup_code = ""


def setup_open() -> bool:
    with db.connect() as c:
        return config.SETUP_MODE or db.setting(c, "oidc_confirmed") != "true"


def new_setup_code() -> None:
    global _setup_code
    _setup_code = secrets.token_hex(8)
    log.warning("Einrichtungscode für %s/setup: %s", config.BASE_URL, _setup_code)


def require_setup(request: Request) -> None:
    if not setup_open():
        raise HTTPException(403, "Die Einrichtung ist abgeschlossen")
    code = request.headers.get("x-setup-code", "").strip()
    if not _setup_code or not secrets.compare_digest(code.encode(), _setup_code.encode()):
        raise HTTPException(403, "Der Code stimmt nicht. Er steht im Log des Containers.")


class ProviderBody(BaseModel):
    issuer: str = Field(min_length=1, max_length=300)
    client_id: str = Field(min_length=1, max_length=200)
    client_secret: str = Field(default="", max_length=500)  # leer: bisheriges Secret behalten
    admin_group: str = Field(min_length=1, max_length=200)


def provider_view() -> dict:
    p = oidc.current()
    return {"issuer": p.issuer, "client_id": p.client_id, "secret_set": bool(p.client_secret),
            "admin_group": p.admin_group, "callback": oidc.redirect_uri(), "logout_callback": oidc.logout_redirect_uri()}


def save_provider(body: ProviderBody, actor: str, ip: str, keep_session: int = 0) -> bool:
    """Prüft und speichert die PocketID-Werte. Liefert False, wenn sich nichts geändert hat."""
    old = oidc.current()
    new = oidc.Provider(body.issuer.strip().rstrip("/"), body.client_id.strip(),
                        body.client_secret.strip() or old.client_secret, body.admin_group.strip())
    if not (new.issuer and new.client_id and new.admin_group):
        raise HTTPException(400, "Bitte alle Felder ausfüllen")
    if new.issuer != old.issuer and old.client_secret and not body.client_secret.strip():
        raise HTTPException(400, "Trage bei einer neuen PocketID-Adresse auch das Secret neu ein")
    try:
        oidc.check(new)
    except oidc.OidcError as exc:
        raise HTTPException(400, str(exc)) from exc
    if new == old:
        return False
    names = {"issuer": "Adresse", "client_id": "Client-ID", "client_secret": "Secret", "admin_group": "Admin-Gruppe"}
    changed = [label for field, label in names.items() if getattr(new, field) != getattr(old, field)]
    with db.connect() as c:
        for key, value in (("oidc_issuer", new.issuer), ("oidc_client_id", new.client_id),
                           ("oidc_client_secret", new.client_secret), ("admin_group", new.admin_group),
                           ("oidc_confirmed", "false")):
            db.save(c, key, value)
        # Rechte stammen aus den alten Werten: alle anderen müssen sich neu anmelden.
        c.execute("DELETE FROM sessions WHERE id != ?", (keep_session,))
        db.audit(c, actor, "setting_changed", "PocketID: " + ", ".join(changed), ip)
    return True


@app.get("/setup")
def setup_page():
    if not setup_open():
        return RedirectResponse("/login", 303)
    return auth_page("setup", "Einrichtung")


@app.get("/setup/api/state")
def setup_state():
    return {"open": setup_open()}


@app.get("/setup/api/provider", dependencies=[Depends(require_setup)])
def setup_provider():
    return provider_view()


@app.put("/setup/api/provider", dependencies=[Depends(same_origin), Depends(require_setup)])
def setup_save(body: ProviderBody, request: Request):
    save_provider(body, "Einrichtung", _ip(request))
    return {"ok": True}


# ---------- Anmeldung ----------

@app.get("/login")
def login_page(error: str = ""):
    with db.connect() as c:
        name = db.setting(c, "provider_name")
        fresh = not c.execute("SELECT 1 FROM settings WHERE key = 'oidc_client_id'").fetchone()
        untouched = fresh and not db.setting(c, "oidc_client_secret")
    if untouched and not error and setup_open():
        return RedirectResponse("/setup", 303)
    return auth_page("login", "Anmelden", provider=name)


@app.get("/auth/login")
def auth_login(request: Request, next: str | None = None):
    state, nonce, verifier = (secrets.token_urlsafe(32) for _ in range(3))
    try:
        url = oidc.authorize_url(oidc.current(), state, nonce, verifier)
    except (httpx.HTTPError, oidc.OidcError, KeyError, ValueError) as exc:
        log.error("PocketID nicht erreichbar: %s", exc)
        return RedirectResponse("/login?error=provider", 303)
    db.cleanup()
    with db.connect() as c:
        c.execute("INSERT INTO logins VALUES (?,?,?,?,?)",
                  (_hash(state), nonce, verifier, _safe_next(next), int(time.time()) + 600))
    response = RedirectResponse(url, 303)
    _set_cookie(response, config.LOGIN_COOKIE, state, 600)
    return response


@app.get("/auth/callback")
def auth_callback(request: Request, code: str = "", state: str = "", error: str = "", iss: str = ""):
    ip = _ip(request)

    def fail(reason: str, detail: str, actor: str = "-"):
        with db.connect() as c:
            db.audit(c, actor, "login_failed", detail, ip)
        response = RedirectResponse(f"/login?error={reason}", 303)
        _drop_cookie(response, config.LOGIN_COOKIE)
        return response

    cookie = request.cookies.get(config.LOGIN_COOKIE, "")
    if not state or not secrets.compare_digest(cookie.encode(), state.encode()):
        return fail("state", "Ungültiger oder abgelaufener Anmeldevorgang")
    with db.connect() as c:
        pending = c.execute("DELETE FROM logins WHERE state = ? AND expires > ? RETURNING *",
                            (_hash(state), int(time.time()))).fetchall()
    if not pending:
        return fail("state", "Anmeldevorgang abgelaufen")
    if error or not code:
        return fail("denied", "Von PocketID abgelehnt")
    provider = oidc.current()
    if iss and iss.rstrip("/") != provider.issuer:
        return fail("provider", "Antwort von falschem Issuer")
    try:
        claims = oidc.exchange(provider, code, pending[0]["nonce"], pending[0]["verifier"])
    except (httpx.HTTPError, oidc.OidcError, jwt.PyJWTError, KeyError, ValueError) as exc:
        log.error("Anmeldung fehlgeschlagen: %s: %s", type(exc).__name__, exc)
        return fail("provider", f"Prüfung fehlgeschlagen ({type(exc).__name__})")

    now, sub = int(time.time()), claims["sub"]
    email = claims.get("email") or ""
    name = claims.get("name") or claims.get("preferred_username") or email or sub
    groups = claims.get("groups")
    is_admin = isinstance(groups, list) and bool(provider.admin_group) and provider.admin_group in groups
    with db.connect() as c:
        c.execute("INSERT INTO users (sub, name, email, is_admin, first_login, last_login) "
                  "VALUES (?,?,?,?,?,?) ON CONFLICT(sub) DO UPDATE SET name=excluded.name, "
                  "email=excluded.email, is_admin=excluded.is_admin, last_login=excluded.last_login",
                  (sub, name, email, int(is_admin), now, now))
        blocked = c.execute("SELECT blocked FROM users WHERE sub = ?", (sub,)).fetchone()["blocked"]
    if blocked:
        return fail("blocked", "Gesperrter Nutzer", name)

    token = secrets.token_urlsafe(32)
    with db.connect() as c:
        lifetime = int(db.setting(c, "session_hours")) * 3600
        c.execute("INSERT INTO sessions (token_hash, sub, created, expires, last_seen, ip, user_agent, id_token) "
                  "VALUES (?,?,?,?,?,?,?,?)",
                  (_hash(token), sub, now, now + lifetime, now, ip,
                   request.headers.get("user-agent", "-")[:300], claims["id_token"]))
        db.audit(c, name, "login", "Admin" if is_admin else "Nutzer", ip)
        if is_admin and oidc.current() == provider:
            db.save(c, "oidc_confirmed", "true")
    response = RedirectResponse(pending[0]["next"], 303)
    _drop_cookie(response, config.LOGIN_COOKIE)
    _set_cookie(response, config.SESSION_COOKIE, token, lifetime)
    return response


@app.post("/auth/logout", dependencies=[Depends(same_origin)])
def auth_logout(request: Request):
    user = current_user(request)
    target = "/login"
    if user:
        with db.connect() as c:
            if db.setting(c, "provider_logout") == "true":
                target = oidc.logout_url(oidc.current(), user["id_token"]) or target
            c.execute("DELETE FROM sessions WHERE id = ?", (user["session_id"],))
            db.audit(c, user["name"], "logout", "", _ip(request))
    response = JSONResponse({"next": target})
    _drop_cookie(response, config.SESSION_COOKIE)
    return response


@app.get("/auth/me")
def auth_me(request: Request):
    user = current_user(request)
    if not user:
        return {"authenticated": False, "version": config.VERSION}
    return {"authenticated": True, "name": user["name"], "email": user["email"],
            "is_admin": bool(user["is_admin"]), "version": config.VERSION}


# ---------- Admin-Panel ----------

@app.get("/admin")
def admin_page(request: Request):
    user = current_user(request)
    if not user:
        return RedirectResponse("/login?next=/admin", 303)
    if not user["is_admin"]:
        return auth_page("forbidden", "Kein Zugriff", 403)
    return FileResponse(config.FRONTEND_DIR / "index.html")


@app.get("/admin/api/overview")
def admin_overview(_: dict = Depends(require_admin)):
    now = int(time.time())
    provider = oidc.current()
    started = time.perf_counter()
    try:
        ok = httpx.get(f"{provider.issuer}/.well-known/openid-configuration", timeout=5).status_code == 200
    except httpx.HTTPError:
        ok = False
    latency = round((time.perf_counter() - started) * 1000)
    with db.connect() as c:
        def one(sql: str, *args) -> int:
            return c.execute(sql, args).fetchone()[0]
        return {
            "users": one("SELECT COUNT(*) FROM users"),
            "admins": one("SELECT COUNT(*) FROM users WHERE is_admin = 1"),
            "blocked": one("SELECT COUNT(*) FROM users WHERE blocked = 1"),
            "sessions": one("SELECT COUNT(*) FROM sessions WHERE expires > ?", now),
            "logins_24h": one("SELECT COUNT(*) FROM audit WHERE action='login' AND ts > ?", now - 86400),
            "failed_24h": one("SELECT COUNT(*) FROM audit WHERE action='login_failed' AND ts > ?", now - 86400),
            "public_access": db.setting(c, "public_access") == "true",
            "system": {
                "version": config.VERSION, "uptime": int(time.time() - STARTED),
                "db_bytes": db.DB_PATH.stat().st_size, "issuer": provider.issuer,
                "issuer_ok": ok, "issuer_ms": latency, "admin_group": provider.admin_group,
            },
        }


@app.get("/admin/api/users")
def admin_users(admin: dict = Depends(require_admin)):
    with db.connect() as c:
        rows = c.execute(
            "SELECT u.*, (SELECT COUNT(*) FROM sessions s WHERE s.sub = u.sub AND s.expires > ?) AS sessions "
            "FROM users u ORDER BY u.last_login DESC", (int(time.time()),)).fetchall()
    return [{**dict(r), "is_self": r["sub"] == admin["sub"]} for r in rows]


class BlockBody(BaseModel):
    blocked: bool


@app.post("/admin/api/users/{sub}/block", dependencies=[Depends(same_origin)])
def admin_block(sub: str, body: BlockBody, request: Request, admin: dict = Depends(require_admin)):
    if sub == admin["sub"]:
        raise HTTPException(400, "Du kannst dich nicht selbst sperren")
    with db.connect() as c:
        row = c.execute("SELECT name FROM users WHERE sub = ?", (sub,)).fetchone()
        if not row:
            raise HTTPException(404, "Nutzer nicht gefunden")
        c.execute("UPDATE users SET blocked = ? WHERE sub = ?", (int(body.blocked), sub))
        if body.blocked:
            c.execute("DELETE FROM sessions WHERE sub = ?", (sub,))
        db.audit(c, admin["name"], "user_blocked" if body.blocked else "user_unblocked", row["name"], _ip(request))
    return {"ok": True}


@app.get("/admin/api/sessions")
def admin_sessions(admin: dict = Depends(require_admin)):
    with db.connect() as c:
        rows = c.execute(
            "SELECT s.id, s.created, s.expires, s.last_seen, s.ip, s.user_agent, u.name FROM sessions s "
            "JOIN users u ON u.sub = s.sub WHERE s.expires > ? ORDER BY s.last_seen DESC",
            (int(time.time()),)).fetchall()
    return [{**dict(r), "is_current": r["id"] == admin["session_id"]} for r in rows]


@app.delete("/admin/api/sessions/{session_id}", dependencies=[Depends(same_origin)])
def admin_end_session(session_id: int, request: Request, admin: dict = Depends(require_admin)):
    with db.connect() as c:
        row = c.execute("SELECT u.name FROM sessions s JOIN users u ON u.sub = s.sub WHERE s.id = ?",
                        (session_id,)).fetchone()
        if not row:
            raise HTTPException(404, "Sitzung nicht gefunden")
        c.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
        db.audit(c, admin["name"], "session_ended", row["name"], _ip(request))
    return {"ok": True}


@app.get("/admin/api/audit")
def admin_audit(_: dict = Depends(require_admin)):
    with db.connect() as c:
        return [dict(r) for r in c.execute("SELECT * FROM audit ORDER BY id DESC LIMIT 200").fetchall()]


class SettingsBody(BaseModel):
    public_access: bool
    session_hours: int = Field(ge=1, le=720)
    audit_days: int = Field(ge=1, le=3650)
    provider_logout: bool = True
    provider_name: str = Field(min_length=1, max_length=40, pattern=r"\S")


@app.get("/admin/api/settings")
def admin_settings(_: dict = Depends(require_admin)):
    with db.connect() as c:
        return {"public_access": db.setting(c, "public_access") == "true",
                "session_hours": int(db.setting(c, "session_hours")),
                "audit_days": int(db.setting(c, "audit_days")),
                "provider_name": db.setting(c, "provider_name"),
                "provider_logout": db.setting(c, "provider_logout") == "true"}


@app.put("/admin/api/settings", dependencies=[Depends(same_origin)])
def admin_save_settings(body: SettingsBody, request: Request, admin: dict = Depends(require_admin)):
    values = {"public_access": str(body.public_access).lower(), "session_hours": str(body.session_hours),
              "audit_days": str(body.audit_days), "provider_name": body.provider_name.strip(),
              "provider_logout": str(body.provider_logout).lower()}
    with db.connect() as c:
        for key, value in values.items():
            old = db.setting(c, key)
            if old != value:
                db.save(c, key, value)
                db.audit(c, admin["name"], "setting_changed", f"{key}: {old} → {value}", _ip(request))
    return body


@app.get("/admin/api/provider")
def admin_provider(_: dict = Depends(require_admin)):
    return provider_view()


@app.put("/admin/api/provider", dependencies=[Depends(same_origin)])
def admin_save_provider(body: ProviderBody, request: Request, admin: dict = Depends(require_admin)):
    changed = save_provider(body, admin["name"], _ip(request), admin["session_id"])
    if changed:
        new_setup_code()
    return {"changed": changed}


# ---------- Java-Backend ----------

METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"]
MAX_BODY = 51 * 1024 * 1024


@app.api_route("/api/sql/{path:path}", methods=METHODS)
@app.api_route("/api/files/{path:path}", methods=METHODS)
@app.api_route("/api/files", methods=METHODS)
@app.api_route("/api/ingest/{path:path}", methods=METHODS)
async def backend(request: Request):
    """Prüft Anmeldung und Herkunft und nennt dem Backend den Nutzer. Gäste kommen nie durch."""
    user = current_user(request)
    if not user:
        raise HTTPException(401, "Nicht angemeldet")
    if request.method != "GET":
        same_origin(request)
    headers = {"X-Aurora-User": user["sub"], "X-Aurora-Admin": "true" if user["is_admin"] else "false",
               "X-Aurora-Name": quote(user["name"], safe=""),
               "Content-Type": "application/json"}
    body = bytearray()
    async for chunk in request.stream():
        body += chunk
        if len(body) > MAX_BODY:
            raise HTTPException(413, "Die Datei ist größer als 50 MB.")
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(60, connect=5)) as client:
            r = await client.request(request.method, config.API_URL + request.url.path,
                                     content=bytes(body), headers=headers)
    except httpx.HTTPError as exc:
        log.error("Java-Backend nicht erreichbar: %s", type(exc).__name__)
        raise HTTPException(502, "Das Backend ist gerade nicht erreichbar.") from exc
    kind = r.headers.get("content-type", "")
    # Hochgeladene Dateien nie als Seite öffnen, sie könnten Skripte enthalten.
    extra = {} if kind.startswith("application/json") else {"Content-Disposition": "attachment"}
    return Response(r.content, r.status_code, headers=extra, media_type=kind or None)


# ---------- Seiten und Dateien ----------

@app.get("/healthz")
def healthz():
    with db.connect() as c:
        c.execute("SELECT 1")
    return {"status": "ok"}


@app.get("/")
def index():
    return RedirectResponse(HOME, 303)


for shared in ("css", "fonts"):
    app.mount(f"/ui/{shared}", StaticFiles(directory=config.SHARED_DIR / shared), name=f"ui-{shared}")
app.mount("/ui", StaticFiles(directory=config.ADMIN_DIR / "static"), name="ui")


def may_view(request: Request) -> bool:
    if current_user(request):
        return True
    with db.connect() as c:
        return db.setting(c, "public_access") == "true"


@app.get("/assets/{name}")
def frontend_asset(name: str, request: Request):
    if name not in ASSETS:
        raise HTTPException(404, "Datei nicht gefunden")
    if not may_view(request):
        raise HTTPException(401, "Nicht angemeldet")
    return FileResponse(config.FRONTEND_DIR / "assets" / name)


@app.get("/{page}")
def frontend_page(page: str, request: Request):
    if page not in PAGES:
        raise HTTPException(404, "Seite nicht gefunden")
    if not may_view(request):
        return RedirectResponse(f"/login?next={quote('/' + page)}", 303)
    return FileResponse(config.FRONTEND_DIR / "index.html")
