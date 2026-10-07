# KAEN Production & Hackathon Deployment Guide

## Production Architecture
- **Frontend**: Next.js deployed on Vercel / Node container cluster.
- **Backend**: FastAPI running with Uvicorn / Gunicorn workers.
- **Database**: PostgreSQL 16 managed database with Alembic migration pipeline.
- **Cache / Events**: Redis 7 cluster for pub-sub and distributed rate-limiting.
- **AI Infrastructure**: Nebius Token Factory or Google Gemini API.

## Environment Configuration
Set environment variables in production:
```env
LLM_PROVIDER=nebius # or gemini
NEBIUS_API_KEY=<key>
NEBIUS_TOKEN_FACTORY_BASE_URL=<url>
NEBIUS_FAST_MODEL=<nvidia-model-id>
DATABASE_URL=postgresql+psycopg://user:pass@host:5432/kaen
JWT_SECRET=<strong-random-key>
KAEN_ENV=production
```

## Docker Deployment
```bash
docker compose up -d --build
```
This runs PostgreSQL, Redis, Backend (auto-runs `alembic upgrade head`), and Frontend.
