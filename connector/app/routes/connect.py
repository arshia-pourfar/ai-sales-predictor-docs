"""Connection management routes: test + save connection, list status."""

import logging

from fastapi import APIRouter, HTTPException

from ..schemas import ConnectResponse, ConnectStatusResponse, StatusItem, StoreConnection
from ..services.connection_store import list_connections, save_connection
from ..services.connection_test import test_connection
from ..services.gateway_client import gateway_client

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/connect", tags=["connect"])


@router.post("", response_model=ConnectResponse)
async def connect(conn: StoreConnection):
    """Test the supplied database connection; if it works, save (encrypted)."""
    result = await test_connection(conn)
    if not result.get("ok"):
        raise HTTPException(status_code=400, detail=result.get("error", "Connection test failed"))

    try:
        record = save_connection(
            database_type=conn.database_type,
            host=conn.host,
            port=conn.port or {"postgres": 5432, "mysql": 3306, "mongo": 27017}.get(conn.database_type, 5432),
            database_name=conn.database_name or "",
            username=conn.username or "",
            password=conn.password,
            store_id=conn.store_id or "",
            name=conn.name or f"{conn.host}:{conn.port or 0}",
            mapping=(conn.mapping.model_dump() if conn.mapping else None),
        )
    except Exception as exc:  # noqa: BLE001
        logger.error("Failed to save connection: %s", exc)
        raise HTTPException(status_code=500, detail="Failed to save connection") from exc

    # Tell the gateway the metadata so the dashboard can display it.
    try:
        await gateway_client.register_connection(
            {
                "connection_id": record.id,
                "store_id": record.store_id or "",
                "database_type": record.database_type,
                "host": record.host,
                "port": record.port,
                "database_name": record.database_name,
                "username": record.username,
                "is_active": record.is_active,
            }
        )
    except Exception as exc:  # noqa: BLE001
        logger.warning("Gateway register skip: %s", exc)

    return ConnectResponse(
        success=True,
        message="Connection tested and saved",
        connection_id=record.id,
        details=result,
    )


@router.get("/status", response_model=ConnectStatusResponse)
async def status():
    """Return saved connections and their last sync state (no credentials)."""
    rows = list_connections()
    items = [
        StatusItem(
            id=r.id,
            name=r.name,
            store_id=r.store_id,
            database_type=r.database_type,
            host=r.host,
            port=r.port,
            database_name=r.database_name,
            is_active=r.is_active,
            last_sync_status=r.last_sync_status,
            last_sync_at=r.last_sync_at.isoformat() if r.last_sync_at else None,
            error_message=r.error_message,
        )
        for r in rows
    ]
    return ConnectStatusResponse(connections=items)