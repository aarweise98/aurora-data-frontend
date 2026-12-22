# aurora-data
Aurora Data Platform

React-Frontend plus Web-Container: Er liefert das Frontend aus, übernimmt die Anmeldung über PocketID und enthält das Admin-Panel unter `/admin`. Unter `/api/sql` reicht er Abfragen an das Java-Backend weiter, das als zweiter Container läuft (Repo `aurora-data-backend`, Ordner `aurora-query`).

| Ordner | Inhalt |
| --- | --- |
| `src/`, `assets/` | React-Frontend (Vite) mit Administration unter `src/pages/admin/` |
| `web/app/` | Auslieferung, Anmeldung, Admin-API (FastAPI) |
| `web/admin/` | Login, Einrichtung und Sperrseite |
| `web/tests/` | Tests und ein kleiner Ersatz für PocketID |
| `deploy/` | Compose-Datei für den Docker Manager von Hostinger |

## PocketID

1. Gruppe mit dem Namen `aurora_admins` anlegen und Admins zuordnen.
2. OIDC-Client anlegen: Callback-URL `https://aurora.weise.uk/auth/callback`, Logout-Callback-URL `https://aurora.weise.uk/login`, Public Client aus, PKCE an, unter den erweiterten Optionen die Client-ID `aurora-data`.
3. Beim Client die Gruppen erlauben, die sich anmelden dürfen.
4. `https://aurora.weise.uk/setup` öffnen, den Einrichtungscode aus dem Container-Log eingeben und das Client-Secret eintragen.

Die Einrichtung schließt sich mit der ersten Admin-Anmeldung. Danach stehen alle Werte im Admin-Panel unter „Einstellungen“. Kommt niemand mehr hinein, öffnet `SETUP_MODE=true` die Einrichtung wieder.

Admin-Rechte werden bei jeder Anmeldung neu aus der Gruppe gelesen.

## Lokal starten

```bash
npm ci && npm run build
pip install -r web/requirements.txt pytest
python -m pytest web/tests -q
uvicorn --app-dir web/tests fake_pocketid:app --port 9000 &
OIDC_ISSUER=http://localhost:9000 OIDC_CLIENT_ID=aurora-data uvicorn --app-dir web app.main:app --port 8000
```

Ein Push auf `master` testet den Code und baut `ghcr.io/aarweise98/aurora-data-frontend`. Danach im Docker Manager das Projekt `aurora` aktualisieren.
