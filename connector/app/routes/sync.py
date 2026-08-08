"""Sync trigger routes: products / orders / customers / all."""

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException

from ..schemas import SyncRequest, SyncResponse
from ..services.connection_store import get_connection
from ..sync.runner import run_sync

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/sync", tags=["sync"])


async def _do_sync(kind: str, req: SyncRequest, limit_override: int | None = None) -> dict:
    if not req.connection_id and not req.connection:
        raise HTTPException(status_code=400, detail="Provide connection_id or connection")

    limit = limit_override or req.limit
    try:
        return await run_sync(
            connection_id=req.connection_id,
            inline=req.connection,
            kind=kind,
            since=req.since,
            limit=limit,
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        logger.error("Sync %s failed: %s", kind, exc)
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@router.post("/products", response_model=SyncResponse)
async def sync_products(req: SyncRequest):
    return await _do_sync("products", req)


@router.post("/orders", response_model=SyncResponse)
async def sync_orders(req: SyncRequest):
    return await _do_sync("orders", req)


@router.post("/customers", response_model=SyncResponse)
async def sync_customers(req: SyncRequest):
    return await _do_sync("customers", req)


@router.post("/sales", response_model=SyncResponse)
async def sync_sales(req: SyncRequest):
    return await _do_sync("sales", req)


@router.post("/order-items", response_model=SyncResponse)
async def sync_order_items(req: SyncRequest):
    return await _do_sync("order_items", req)


@router.post("/all", response_model=SyncResponse)
async def sync_all(req: SyncRequest):
    """Sync all four entities for one store, push each to the gateway."""
    results = {}
    for kind in ("products", "orders", "customers", "sales"):
        try:
            results[kind] = await _do_sync(kind, req)
        except HTTPException as exc:
            results[kind] = {"success": False, "count": 0, "errors": [exc.detail]}

    ok = all(r.get("success") for r in results.values())
    total = sum(r.get("count", 0) for r in results.values())
    errors = [e for r in results.values() for e in r.get("errors", [])]

    return SyncResponse(
        success=ok,
        kind="all",
        connection_id=req.connection_id or "",
        store_id="",
        count=total,
        errors=errors,
        synced_at=datetime.now(timezone.utc).isoformat(),
    )