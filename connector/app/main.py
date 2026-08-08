"""AI Sales Platform — Connector service.

FastAPI app that connects to customer databases (PostgreSQL / MySQL / MongoDB),
tests & securely stores connection credentials, and syncs products, orders and
customers into the gateway for the AI engine.
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .database import init_db
from .routes import connect, health, sync
from .scheduler import shutdown_scheduler, start_scheduler

logging.basicConfig(level=getattr(logging, settings.log_level.upper(), logging.INFO))


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    start_scheduler()
    logger = logging.getLogger(__name__)
    logger.info("%s v%s started (gateway=%s)", settings.app_name, settings.app_version, settings.gateway_url)
    yield
    shutdown_scheduler()


app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)

if settings.allow_origins:
    origins = [o.strip() for o in settings.allow_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins if origins and origins != ["*"] else ["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(health.router)
app.include_router(connect.router)
app.include_router(sync.router)