"""OpenID Connect gegen PocketID: Authorization Code Flow mit PKCE."""
import base64
import hashlib
import threading
import time
from urllib.parse import urlencode

import httpx
import jwt

from . import config

ALGORITHMS = ["RS256", "PS256", "ES256", "ES384"]
_lock = threading.Lock()
_meta: dict | None = None
_meta_at = 0.0
_jwks: jwt.PyJWKClient | None = None


class OidcError(Exception):
    pass


def metadata() -> dict:
    global _meta, _meta_at, _jwks
    with _lock:
        if _meta is None or time.time() - _meta_at > 3600:
            r = httpx.get(f"{config.OIDC_ISSUER}/.well-known/openid-configuration", timeout=8)
            r.raise_for_status()
            data = r.json()
            if data.get("issuer", "").rstrip("/") != config.OIDC_ISSUER:
                raise OidcError("Issuer stimmt nicht mit OIDC_ISSUER überein")
            _meta, _meta_at = data, time.time()
            _jwks = jwt.PyJWKClient(data["jwks_uri"], timeout=8)
        return _meta


def redirect_uri() -> str:
    return f"{config.BASE_URL}/auth/callback"


def authorize_url(state: str, nonce: str, verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode()).digest()
    return metadata()["authorization_endpoint"] + "?" + urlencode({
        "response_type": "code",
        "client_id": config.OIDC_CLIENT_ID,
        "redirect_uri": redirect_uri(),
        "scope": "openid profile email groups",
        "state": state,
        "nonce": nonce,
        "code_challenge": base64.urlsafe_b64encode(digest).rstrip(b"=").decode(),
        "code_challenge_method": "S256",
    })


def exchange(code: str, nonce: str, verifier: str) -> dict:
    """Tauscht den Code ein, prüft das ID-Token und liefert die Claims."""
    meta = metadata()
    form = {"grant_type": "authorization_code", "code": code,
            "redirect_uri": redirect_uri(), "code_verifier": verifier}
    auth = None
    if config.OIDC_CLIENT_SECRET:
        auth = httpx.BasicAuth(config.OIDC_CLIENT_ID, config.OIDC_CLIENT_SECRET)
    else:
        form["client_id"] = config.OIDC_CLIENT_ID
    r = httpx.post(meta["token_endpoint"], data=form, auth=auth, timeout=10)
    if r.status_code != 200:
        raise OidcError(f"Token-Endpunkt antwortete mit {r.status_code}")
    tokens = r.json()

    key = _jwks.get_signing_key_from_jwt(tokens["id_token"]).key
    claims = jwt.decode(tokens["id_token"], key, algorithms=ALGORITHMS,
                        audience=config.OIDC_CLIENT_ID, issuer=meta["issuer"], leeway=30,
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
    return {**claims, **info}
