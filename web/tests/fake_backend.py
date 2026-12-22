"""Ersatz für das Java-Backend in Tests: antwortet mit dem, was angekommen ist."""
from fastapi import FastAPI, Request, Response

app = FastAPI()


@app.api_route("/{path:path}", methods=["GET", "POST", "PUT", "PATCH", "DELETE"])
async def echo(path: str, request: Request):
    if path.endswith("/raw"):
        return Response(b"<script>", media_type="application/octet-stream")
    return {"path": path, "method": request.method, "body": (await request.body()).decode(),
            "user": request.headers.get("x-aurora-user"), "admin": request.headers.get("x-aurora-admin"),
            "name": request.headers.get("x-aurora-name"), "cookie": request.headers.get("cookie")}
