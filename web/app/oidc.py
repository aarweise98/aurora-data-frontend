"""OpenID Connect gegen PocketID: Authorization Code Flow mit PKCE."""
import base64
import hashlib
import threading
import time
from dataclasses import dataclass
from urllib.parse import urlencode, urlsplit

import httpx
import jwt

from . import config, db

ALGORITHMS = ["RS256", "PS256", "ES256", "ES384"]
_lock = threading.Lock()
_cache: dict[str, tuple[float, dict, jwt.PyJWKClient]] = {}


class OidcError(Exception):
    pass


@dataclass(frozen=True)
class Provider:
    issuer: str
    client_id: str
    client_secret: str
    admin_group: str

    def client_auth(self) -> dict:
        """Privater Client: HTTP Basic. Public Client: nur die Client-ID im Formular."""
        if self.client_secret:
            return {"auth": httpx.BasicAuth(self.client_id, self.client_secret)}
        return {}


def current() -> Provider:
    with db.connect() as c:
        return Provider(db.setting(c, "oidc_issuer"), db.setting(c, "oidc_client_id"),
                        db.setting(c, "oidc_client_secret"), db.setting(c, "admin_group"))


def _load(issuer: str) -> tuple[dict, jwt.PyJWKClient]:
    with _lock:
        hit = _cache.get(issuer)
        if hit is None or time.time() - hit[0] > 3600:
            r = httpx.get(f"{issuer}/.well-known/openid-configuration", timeout=8)
            r.raise_for_status()
            data = r.json()
            if data.get("issuer", "").rstrip("/") != issuer:
                raise OidcError("Der Anbieter nennt eine andere Adresse als die eingetragene")
            hit = (time.time(), data, jwt.PyJWKClient(data["jwks_uri"], timeout=8))
            _cache.clear()
            _cache[issuer] = hit
        return hit[1], hit[2]


def redirect_uri() -> str:
    return f"{config.BASE_URL}/auth/callback"


def logout_redirect_uri() -> str:
    return f"{config.BASE_URL}/login"


def logout_url(p: Provider, id_token: str) -> str | None:
    """Adresse, die auch die Sitzung beim Anbieter beendet. None, wenn das nicht möglich ist."""
    try:
        endpoint = _load(p.issuer)[0].get("end_session_endpoint")
    except (httpx.HTTPError, OidcError, KeyError, ValueError):
        return None
    if not endpoint or not id_token:
        return None
    return endpoint + "?" + urlencode({"id_token_hint": id_token, "client_id": p.client_id,
                                       "post_logout_redirect_uri": logout_redirect_uri()})


def check(p: Provider) -> None:
    """Prüft Adresse, Client-ID und Secret, bevor sie gespeichert werden. Wirft OidcError mit lesbarem Grund."""
    url = urlsplit(p.issuer)
    if url.scheme != "https" and url.hostname not in {"localhost", "127.0.0.1"} or not url.hostname:
        raise OidcError("Die PocketID-Adresse muss mit https:// beginnen")
    try:
        meta, _ = _load(p.issuer)
        # Ein erfundener Code: stimmt der Client, lehnt PocketID nur den Code ab, sonst den Client.
        form = {"grant_type": "authorization_code", "code": "aurora-check", "redirect_uri": redirect_uri(),
                "code_verifier": "aurora-check-" + "x" * 40}
        if not p.client_secret:
            form["client_id"] = p.client_id
        r = httpx.post(meta["token_endpoint"], data=form, timeout=10, **p.client_auth())
    except (httpx.HTTPError, httpx.InvalidURL, KeyError, ValueError) as exc:
        raise OidcError("PocketID ist unter dieser Adresse nicht erreichbar") from exc
    try:
        error = r.json().get("error")
    except (ValueError, AttributeError):
        error = None
    if r.status_code == 401 or error == "invalid_client":
        raise OidcError("PocketID kennt diese Kombination aus Client-ID und Secret nicht")


def authorize_url(p: Provider, state: str, nonce: str, verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode()).digest()
    return _load(p.issuer)[0]["authorization_endpoint"] + "?" + urlencode({
        "response_type": "code",
        "client_id": p.client_id,
        "redirect_uri": redirect_uri(),
        "scope": "openid profile email groups",
        "state": state,
        "nonce": nonce,
        "code_challenge": base64.urlsafe_b64encode(digest).rstrip(b"=").decode(),
        "code_challenge_method": "S256",
    })


def exchange(p: Provider, code: str, nonce: str, verifier: str) -> dict:
    """Tauscht den Code ein, prüft das ID-Token und liefert die Claims."""
    meta, jwks = _load(p.issuer)
    form = {"grant_type": "authorization_code", "code": code,
            "redirect_uri": redirect_uri(), "code_verifier": verifier}
    if not p.client_secret:
        form["client_id"] = p.client_id
    r = httpx.post(meta["token_endpoint"], data=form, timeout=10, **p.client_auth())
    if r.status_code != 200:
        raise OidcError(f"Token-Endpunkt antwortete mit {r.status_code}")
    tokens = r.json()

    key = jwks.get_signing_key_from_jwt(tokens["id_token"]).key
    claims = jwt.decode(tokens["id_token"], key, algorithms=ALGORITHMS,
                        audience=p.client_id, issuer=meta["issuer"], leeway=30,
                        options={"require": ["exp", "iat", "sub", "aud", "iss"]})
    if claims.get("nonce") != nonce:
        raise OidcError("Nonce stimmt nicht überein")

    # Name, E-Mail und Gruppen liefert der Userinfo-Endpunkt verlässlich.
    u = httpx.get(meta["userinfo_endpoint"], timeout=10,
                  headers={"Authorization": f"Bearer {tokens['access_token']}"})
    if u.status_code != 200:
        raise OidcError(f"Userinfo-Endpunkt antwortete mit {u.status_code}")
    info = u.json()
    if info.get("sub") != claims["sub"]:
        raise OidcError("Userinfo gehört zu einem anderen Nutzer")
    return {**claims, **info, "id_token": tokens["id_token"]}
