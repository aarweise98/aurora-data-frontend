"""Kleiner OIDC-Provider für Tests und lokale Entwicklung. Nie im Image enthalten.

Start: uvicorn --app-dir web/tests fake_pocketid:app --port 9000
Nutzerwahl über /as/admin bzw. /as/user (gilt für die nächste Anmeldung).
"""
import base64
import hashlib
import os
import secrets
import time
from urllib.parse import parse_qsl

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse
from jwt.algorithms import RSAAlgorithm

ISSUER = os.getenv("FAKE_ISSUER", "http://localhost:9000")
USERS = {
    "admin": {"sub": "u-admin", "name": "Ada Admin", "email": "ada@example.test", "groups": ["aurora_admins"]},
    "user": {"sub": "u-user", "name": "Uwe User", "email": "uwe@example.test", "groups": ["family"]},
}
key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
state = {"user": "admin", "tamper": None, "secret": None}
codes, tokens = {}, {}
app = FastAPI()


@app.get("/as/{who}")
def become(who: str):
    state["user"] = who
    return USERS[who]


@app.get("/.well-known/openid-configuration")
def discovery():
    return {"issuer": ISSUER, "authorization_endpoint": f"{ISSUER}/authorize", "token_endpoint": f"{ISSUER}/token",
            "userinfo_endpoint": f"{ISSUER}/userinfo", "end_session_endpoint": f"{ISSUER}/end-session", "jwks_uri": f"{ISSUER}/jwks"}


@app.get("/jwks")
def jwks():
    return {"keys": [{**RSAAlgorithm.to_jwk(key.public_key(), as_dict=True), "kid": "k1", "alg": "RS256", "use": "sig"}]}


@app.get("/authorize")
def authorize(request: Request):
    q = dict(request.query_params)
    code = secrets.token_urlsafe(8)
    codes[code] = {**q, "user": state["user"]}
    return RedirectResponse(f"{q['redirect_uri']}?code={code}&state={q['state']}&iss={ISSUER}", 303)


@app.post("/token")
async def token(request: Request):
    form = dict(parse_qsl((await request.body()).decode()))
    code, code_verifier, redirect_uri, client_id = (form.get(k, "") for k in ("code", "code_verifier", "redirect_uri", "client_id"))
    if request.headers.get("authorization", "").startswith("Basic "):
        client_id, _, secret = base64.b64decode(request.headers["authorization"][6:]).decode().partition(":")
    else:
        secret = None
    if client_id not in {"aurora", "aurora-data"} or secret != state["secret"]:
        return JSONResponse({"error": "invalid_client"}, 401)
    q = codes.pop(code, None)
    if not q or q["redirect_uri"] != redirect_uri or q["client_id"] != client_id:
        raise HTTPException(400)
    if base64.urlsafe_b64encode(hashlib.sha256(code_verifier.encode()).digest()).rstrip(b"=").decode() != q["code_challenge"]:
        raise HTTPException(400)
    now = int(time.time())
    claims = {"iss": ISSUER, "aud": client_id, "sub": USERS[q["user"]]["sub"], "iat": now, "exp": now + 300, "nonce": q["nonce"]}
    if state["tamper"]:
        claims.update(state["tamper"])
    access = secrets.token_urlsafe(8)
    tokens[access] = q["user"]
    return {"access_token": access, "token_type": "Bearer", "id_token": jwt.encode(claims, key, "RS256", headers={"kid": "k1"})}


@app.get("/end-session")
def end_session(id_token_hint: str, post_logout_redirect_uri: str):
    jwt.decode(id_token_hint, key.public_key(), ["RS256"], options={"verify_aud": False})
    return RedirectResponse(post_logout_redirect_uri, 303)


@app.get("/userinfo")
def userinfo(request: Request):
    return USERS[tokens[request.headers["authorization"].removeprefix("Bearer ")]]
