FROM node:22-slim AS frontend
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY index.html vite.config.js ./
COPY assets assets
COPY src src
RUN npm run build

FROM python:3.13-slim

ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 DATA_DIR=/data
WORKDIR /srv/aurora

COPY web/requirements.txt web/requirements.txt
RUN pip install --no-cache-dir -r web/requirements.txt

COPY web/app web/app
COPY web/admin web/admin
COPY assets/css assets/css
COPY assets/fonts assets/fonts
COPY --from=frontend /build/dist dist

RUN useradd --system --uid 10001 --no-create-home aurora && mkdir /data && chown aurora /data
USER aurora
VOLUME /data
EXPOSE 8000

ARG APP_VERSION=dev
ENV APP_VERSION=$APP_VERSION

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD \
  ["python", "-c", "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/healthz', timeout=4)"]

# Der Container ist nur über Traefik erreichbar, deshalb wird dessen X-Forwarded-For vertraut.
CMD ["uvicorn", "app.main:app", "--app-dir", "web", "--host", "0.0.0.0", "--port", "8000", \
     "--proxy-headers", "--forwarded-allow-ips", "*"]
