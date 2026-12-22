"""Startwerte aus Umgebungsvariablen. Pflicht ist nur BASE_URL."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def _flag(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {"1", "true", "yes", "on"}


BASE_URL = os.getenv("BASE_URL", "http://localhost:8000").rstrip("/")
# Startwerte. Was im Admin-Panel oder in der Einrichtung gespeichert wird, hat Vorrang (siehe db.DEFAULTS).
OIDC_ISSUER = os.getenv("OIDC_ISSUER", "").strip().rstrip("/") or "https://login.weise.uk"
OIDC_CLIENT_ID = os.getenv("OIDC_CLIENT_ID", "").strip() or "aurora-data"
OIDC_CLIENT_SECRET = os.getenv("OIDC_CLIENT_SECRET", "").strip()
ADMIN_GROUP = os.getenv("ADMIN_GROUP", "").strip() or "aurora_admins"
# Notausgang, falls sich niemand mehr anmelden kann: öffnet die Einrichtung wieder.
SETUP_MODE = _flag("SETUP_MODE", False)
COOKIE_SECURE = _flag("COOKIE_SECURE", BASE_URL.startswith("https://"))
DATA_DIR = Path(os.getenv("DATA_DIR", ROOT / "data"))
# Ergebnis von "npm run build"
FRONTEND_DIR = Path(os.getenv("FRONTEND_DIR", ROOT / "dist"))
SHARED_DIR = ROOT / "assets"  # Styles und Schrift, auch für Login und Admin-Panel
# Java-Backend im selben Compose-Projekt, von außen nicht erreichbar
API_URL = os.getenv("API_URL", "http://api:8080").rstrip("/")
ADMIN_DIR = Path(os.getenv("ADMIN_DIR", ROOT / "web" / "admin"))
VERSION = os.getenv("APP_VERSION", "dev")

# __Host- erzwingt Secure, Path=/ und keine Domain; geht nur über HTTPS.
_PREFIX = "__Host-" if COOKIE_SECURE else ""
SESSION_COOKIE = f"{_PREFIX}aurora_session"
LOGIN_COOKIE = f"{_PREFIX}aurora_login"
