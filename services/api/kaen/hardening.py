import os
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from .ratelimit import RateLimiter
from .services import origin_allowed

general, auth = RateLimiter(600, 60), RateLimiter(60, 60)
HEADERS = {"X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "no-referrer",
           "Strict-Transport-Security": "max-age=31536000; includeSubDomains", "Cache-Control": "no-store"}


def harden(app: FastAPI) -> None:
    origins = [o for o in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",") if o]
    app.add_middleware(CORSMiddleware, allow_origins=origins, allow_methods=["GET", "POST"], allow_headers=["Authorization", "Content-Type"])

    @app.middleware("http")
    async def guard(request: Request, call_next):
        if not origin_allowed(request.method, request.headers.get("origin"), origins):
            return JSONResponse({"detail": "origin not allowed"}, status_code=403)
        ip = request.client.host if request.client else "unknown"
        lim = auth if request.url.path.startswith("/api/auth") else general
        if not lim.allow(f"{ip}:{request.url.path.startswith('/api/auth')}"):
            return JSONResponse({"detail": "rate limit exceeded"}, status_code=429, headers={"Retry-After": "60"})
        try:
            resp = await call_next(request)
        except Exception as exc:  # no stack traces to clients
            import logging
            logging.error(f"Unhandled exception on {request.url.path}: {exc}", exc_info=True)
            resp = JSONResponse({"detail": "internal error"}, status_code=500)
        resp.headers.update(HEADERS)
        return resp
