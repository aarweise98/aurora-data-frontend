"""Konfiguration ausschließlich über Umgebungsvariablen."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _flag(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


BASE_URL = os.getenv("BASE_URL", "http://localhost:8000").rstrip("/")
OIDC_ISSUER = os.getenv("OIDC_ISSUER", "https://login.weise.uk").rstrip("/")
OIDC_CLIENT_ID = os.getenv("OIDC_CLIENT_ID", "").strip()
# Optional: leer lassen, wenn der Client in PocketID als "Public Client" (PKCE) angelegt ist.
OIDC_CLIENT_SECRET = os.getenv("OIDC_CLIENT_SECRET", "").strip()
ADMIN_GROUP = os.getenv("ADMIN_GROUP", "aurora_admins").strip()
COOKIE_SECURE = _flag("COOKIE_SECURE", BASE_URL.startswith("https://"))
DATA_DIR = Path(os.getenv("DATA_DIR", ROOT / "data"))
# Ergebnis von "npm run build"
FRONTEND_DIR = Path(os.getenv("FRONTEND_DIR", ROOT / "dist"))
BASE_CSS = ROOT / "assets" / "css" / "all.css"
ADMIN_DIR = Path(os.getenv("ADMIN_DIR", ROOT / "web" / "admin"))
VERSION = os.getenv("APP_VERSION", "dev")
AUDIT_DAYS = 90

# __Host- erzwingt Secure, Path=/ und keine Domain; geht nur über HTTPS.
_PREFIX = "__Host-" if COOKIE_SECURE else ""
SESSION_COOKIE = f"{_PREFIX}aurora_session"
LOGIN_COOKIE = f"{_PREFIX}aurora_login"
