# Local Development Guide

## Quick Start (Backend)
```bash
cd services/api
python -m venv venv
# On Windows: venv\Scripts\activate
# On Linux/macOS: source venv/bin/activate
pip install -r requirements.txt

# Run backend tests
python -m unittest discover tests

# Run Alembic migrations
python -m alembic upgrade head

# Seed demo database
python -m kaen.seed

# Start FastAPI server
uvicorn kaen.app:app --reload --port 8000
```

## Quick Start (Frontend)
```bash
cd apps/web
npm install
npm run typecheck
npm run lint
npm run build
npm run dev
```

## Running via Docker Compose
```bash
cp .env.example .env
docker compose build
docker compose up
```

Open http://localhost:3000 to access the KAEN Operations Console.
