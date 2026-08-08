"""Test a customer database connection without persisting anything."""

import logging
from typing import Optional

from ..schemas import StoreConnection
from .encryption import encryption_service

logger = logging.getLogger(__name__)

try:
    import asyncpg  # noqa: F401
except ImportError:  # pragma: no cover
    asyncpg = None

try:
    import aiomysql  # noqa: F401
except ImportError:  # pragma: no cover
    aiomysql = None

try:
    import motor  # noqa: F401
except ImportError:  # pragma: no cover
    motor = None


async def test_connection(conn: "StoreConnection") -> dict:
    """Open a minimal connection, run a trivial query, and return status."""
    if conn.database_type == "postgres":
        return await _test_postgres(conn)
    if conn.database_type == "mysql":
        return await _test_mysql(conn)
    if conn.database_type == "mongo":
        return await _test_mongo(conn)
    return {"ok": False, "error": f"Unsupported database_type: {conn.database_type}"}


async def _test_postgres(conn: "StoreConnection") -> dict:
    if asyncpg is None:
        return {"ok": False, "error": "asyncpg is not installed"}
    try:
        pw = encryption_service.decrypt(conn.password) if ":" in conn.password else conn.password
        db = conn.database_name or conn.username or "postgres"
        dsn = f"postgresql://{_quote(conn.username or '')}:{_quote(pw or '')}@{conn.host}:{conn.port or 5432}/{_quote(db)}"
        client = await asyncpg.connect(dsn, timeout=8)
        version = await client.fetchval("SELECT version()")
        await client.close()
        return {"ok": True, "engine": "postgres", "version": str(version)[:60]}
    except Exception as exc:  # noqa: BLE001
        logger.warning("Postgres test failed: %s", exc)
        return {"ok": False, "error": str(exc)}


async def _test_mysql(conn: "StoreConnection") -> dict:
    if aiomysql is None:
        return {"ok": False, "error": "aiomysql is not installed"}
    try:
        pw = encryption_service.decrypt(conn.password) if ":" in conn.password else conn.password
        pool = await aiomysql.create_pool(
            host=conn.host,
            port=conn.port or 3306,
            user=conn.username or "",
            password=pw or "",
            db=conn.database_name,
            autocommit=True,
            maxsize=1,
        )
        async with pool.acquire() as cur:
            async with cur.cursor() as c:
                await c.execute("SELECT VERSION()")
                (version,) = await c.fetchone()
        pool.close()
        await pool.wait_closed()
        return {"ok": True, "engine": "mysql", "version": str(version)[:60]}
    except Exception as exc:  # noqa: BLE001
        logger.warning("MySQL test failed: %s", exc)
        return {"ok": False, "error": str(exc)}


async def _test_mongo(conn: "StoreConnection") -> dict:
    if motor is None:
        return {"ok": False, "error": "motor is not installed"}
    try:
        from motor.motor_asyncio import AsyncIOMotorClient

        pw = encryption_service.decrypt(conn.password) if ":" in conn.password else conn.password
        uri = build_mongo_uri(conn, pw)
        client = AsyncIOMotorClient(uri, serverSelectionTimeoutMS=10000)
        info = await client.server_info()
        await client.close()
        return {"ok": True, "engine": "mongo", "version": str(info.get("version", ""))[:60]}
    except Exception as exc:  # noqa: BLE001
        logger.warning("Mongo test failed: %s", exc)
        return {"ok": False, "error": str(exc)}


def build_mongo_uri(conn: "StoreConnection", password: Optional[str] = None) -> str:
    pw = password or conn.password
    auth = ""
    if conn.username:
        auth = f"{_quote(conn.username)}:{_quote(pw or '')}@"
    dbname = conn.database_name or ""
    return f"mongodb://{auth}{conn.host}:{conn.port or 27017}/{_quote(dbname)}"


def _quote(value: str) -> str:
    return value  # SQLAlchemy/async drivers handle quoting in DSNs