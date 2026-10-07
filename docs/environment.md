# Environment
See `.env.example`. Required to run: `JWT_SECRET`, `POSTGRES_PASSWORD` (compose), `LLM_PROVIDER`. Optional: `REDIS_URL` (empty means an in-memory event fallback; events are still persisted in PostgreSQL). `KAEN_ENV=production` marks the session cookie Secure.
