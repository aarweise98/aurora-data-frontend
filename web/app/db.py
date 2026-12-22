"""SQLite im Daten-Volume: Nutzer, Sitzungen, Protokoll, Einstellungen."""
import sqlite3
import time
from contextlib import contextmanager

from . import config

DB_PATH = config.DATA_DIR / "aurora.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    sub TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL,
    is_admin INTEGER NOT NULL DEFAULT 0, blocked INTEGER NOT NULL DEFAULT 0,
    first_login INTEGER NOT NULL, last_login INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, token_hash TEXT NOT NULL UNIQUE,
    sub TEXT NOT NULL REFERENCES users(sub) ON DELETE CASCADE,
    created INTEGER NOT NULL, expires INTEGER NOT NULL, last_seen INTEGER NOT NULL,
    ip TEXT NOT NULL, user_agent TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS logins (
    state TEXT PRIMARY KEY, nonce TEXT NOT NULL, verifier TEXT NOT NULL,
    next TEXT NOT NULL, expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, actor TEXT NOT NULL,
    action TEXT NOT NULL, detail TEXT NOT NULL, ip TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS audit_ts ON audit(ts);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""

DEFAULTS = {
    "public_access": "false", "session_hours": "12", "audit_days": "90", "provider_name": "PocketID",
    "provider_logout": "true",
    "oidc_issuer": config.OIDC_ISSUER, "oidc_client_id": config.OIDC_CLIENT_ID,
    "oidc_client_secret": config.OIDC_CLIENT_SECRET, "admin_group": config.ADMIN_GROUP,
    # "true", sobald sich ein Admin mit den aktuellen PocketID-Werten angemeldet hat.
    "oidc_confirmed": "false",
}


@contextmanager
def connect():
    conn = sqlite3.connect(DB_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def init() -> None:
    config.DATA_DIR.mkdir(parents=True, exist_ok=True)
    with connect() as c:
        c.execute("PRAGMA journal_mode=WAL")
        c.executescript(SCHEMA)
        if "id_token" not in {r["name"] for r in c.execute("PRAGMA table_info(sessions)")}:
            c.execute("ALTER TABLE sessions ADD COLUMN id_token TEXT NOT NULL DEFAULT ''")
    cleanup()


def cleanup() -> None:
    now = int(time.time())
    with connect() as c:
        c.execute("DELETE FROM sessions WHERE expires < ?", (now,))
        c.execute("DELETE FROM logins WHERE expires < ?", (now,))
        c.execute("DELETE FROM audit WHERE ts < ?", (now - int(setting(c, "audit_days")) * 86400,))


def setting(c: sqlite3.Connection, key: str) -> str:
    row = c.execute("SELECT value FROM settings WHERE key = ?", (key,)).fetchone()
    return row["value"] if row else DEFAULTS[key]


def save(c: sqlite3.Connection, key: str, value: str) -> None:
    c.execute("INSERT INTO settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, value))


def audit(c: sqlite3.Connection, actor: str, action: str, detail: str, ip: str) -> None:
    c.execute("INSERT INTO audit (ts, actor, action, detail, ip) VALUES (?,?,?,?,?)",
              (int(time.time()), actor[:200], action, detail[:500], ip))
