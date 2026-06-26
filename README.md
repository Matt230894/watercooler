# WaterCooler

Open-source, self-hosted app for **fair office water cooler rotation**: turns, photo proof, gamification, wall of shame, optional Telegram alerts, and an admin panel.

White-label ready — rename the app, colors, and copy without touching core logic.

## Features

- **Rotation queue** — shuffled fair order, on-turn vs rescue refills
- **Cooler level** — team marks 0–100%; empty overrides the 24h cooldown
- **Wall of shame** — after `SHAME_MIN_HORAS` with cooler at 0%
- **Points & badges** — on-turn (+10), rescue (+5), streaks, achievements
- **Public dashboard** — QR-friendly home; login only for refill/history
- **Reports** — anonymous “someone skipped their turn” flow
- **Admin** — people, phrases JSON, QR codes, Telegram test, new cycle
- **PWA** — installable on phones

## Stack

| Layer | Tech |
|-------|------|
| Backend | FastAPI, SQLAlchemy async, SQLite/PostgreSQL |
| Frontend | React 18, TypeScript, Vite, Tailwind |
| Deploy | Docker Compose (Nginx + 2 services) |

## Quick start (Docker)

```bash
cp backend/.env.example backend/.env
# Edit SECRET_KEY, ADMIN_PASSWORD, APP_BASE_URL

docker compose up --build -d
```

- App: http://localhost:5173  
- API: http://localhost:8000  
- Docs: http://localhost:8000/docs  

Demo seed (optional):

```bash
docker compose exec backend python seed_demo.py
# Alex PIN 1234, Jordan PIN 2345, admin / ADMIN_PASSWORD
```

## Local development

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

**Frontend**

```bash
cd frontend
npm install
npm run dev
```

Windows shortcut: `.\scripts\start-watercooler.ps1`

## White-label branding

### Backend (`.env`)

| Variable | Purpose |
|----------|---------|
| `APP_NAME` | Shown in API / Telegram |
| `APP_TAGLINE` | Subtitle |
| `APP_BASE_URL` | QR links |

Public endpoint: `GET /api/branding`

### Frontend (build-time)

Create `frontend/.env`:

```env
VITE_APP_NAME=Acme Cooler
VITE_APP_TAGLINE=Floor 3 — east wing
```

Colors: edit `frontend/tailwind.config.js` (`brand.*` palette) and `frontend/src/index.css`.

Copy & tone: edit `backend/frases.json` (all user-facing messages). Reload via Admin → Frases or restart backend.

Icons: replace `frontend/public/app-icon.svg`.

## Configuration

See `backend/.env.example`. Important production values:

- `SECRET_KEY` — strong random string
- `ADMIN_PASSWORD` — change after first login
- `DATABASE_URL` — `postgresql+asyncpg://...` for production (add `asyncpg` to requirements)
- `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` — optional notifications

## Project layout

```
watercooler/
├── backend/          FastAPI app, frases.json, seed_demo.py
├── frontend/         React PWA
├── scripts/          start/stop/docker helpers
├── docker-compose.yml
└── LICENSE           MIT
```

## License

MIT — see [LICENSE](LICENSE).  
Derived from an internal office tool; sanitized for public release.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).
