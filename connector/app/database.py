"""Database layer for the connector's own connection registry.

The connector persists connection metadata (host, mapping, encrypted password)
in the AI platform database so that background syncs can re-establish
connections without re-supplying credentials.
"""

import datetime
import uuid
from contextlib import contextmanager
from typing import Iterator, Optional

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    String,
    Text,
    create_engine,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

from .config import settings


class Base(DeclarativeBase):
    pass


class StoreConnectionRecord(Base):
    __tablename__ = "store_connections"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name: Mapped[str] = mapped_column(String(120), default="")
    store_id: Mapped[str] = mapped_column(String(120), index=True, default="")

    database_type: Mapped[str] = mapped_column(String(20))  # postgres | mysql | mongo
    host: Mapped[str] = mapped_column(String(255))
    port: Mapped[int] = mapped_column(default=0)
    database_name: Mapped[str] = mapped_column(String(255), default="")
    username: Mapped[str] = mapped_column(String(255), default="")
    encrypted_password: Mapped[str] = mapped_column(Text, default="")

    # Table / column mapping configuration for this store (JSON).
    mapping: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    is_active: Mapped[bool] = mapped_column(default=True)
    last_sync_status: Mapped[str] = mapped_column(String(40), default="never")
    last_sync_at: Mapped[Optional[datetime.datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    error_message: Mapped[str] = mapped_column(Text, default="")

    created_at: Mapped[datetime.datetime] = mapped_column(DateTime(timezone=True), default=datetime.datetime.utcnow)
    updated_at: Mapped[datetime.datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.datetime.utcnow,
        onupdate=datetime.datetime.utcnow,
    )


def _ai_url_with_driver() -> str:
    """The compose env sets postgresql://... while SQLAlchemy needs a driver."""
    url = settings.ai_database_url
    if url.startswith("postgresql://") or url.startswith("postgres://"):
        if "+psycopg2" not in url:
            url = url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return url


engine = create_engine(
    _ai_url_with_driver(),
    pool_pre_ping=True,
    pool_recycle=1800,
    echo=False,
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def init_db() -> None:
    """Create registry tables if they do not exist."""
    import logging

    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
    Base.metadata.create_all(bind=engine)


@contextmanager
def db_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()