"""Sync orchestration shared by products / orders / customers.

Given either a saved connection_id or an inline connection payload, this opens
the right connector, reads the requested entity, normalizes it via the mapper,
and pushes the result to the gateway.
"""

import logging
from typing import Any, Optional

from ..schemas import StoreConnection
from ..services.connection_store import get_connection
from ..services.encryption import encryption_service
from ..services.gateway_client import gateway_client
from ..services.mapper import map_customer, map_order, map_order_item, map_product, map_sales_per_product

logger = logging.getLogger(__name__)


def resolved_connection(connection_id: Optional[str], inline: Optional[StoreConnection]) -> dict:
    """Resolve into a plain connection dict (password already decrypted)."""
    if inline:
        mapping = inline.mapping.model_dump() if inline.mapping else None
        return {
            "database_type": inline.database_type,
            "host": inline.host,
            "port": inline.port or _default_port(inline.database_type),
            "database_name": inline.database_name,
            "database": inline.database_name,
            "username": inline.username,
            "password": inline.password,
            "store_id": inline.store_id or "",
            "mapping": mapping,
        }
    if connection_id:
        record = get_connection(connection_id)
        if not record:
            raise ValueError("connection_id not found")
        return {
            "database_type": record.database_type,
            "host": record.host,
            "port": record.port,
            "database_name": record.database_name,
            "database": record.database_name,
            "username": record.username,
            "password": encryption_service.decrypt(record.encrypted_password) or "",
            "store_id": record.store_id,
            "mapping": record.mapping,
        }
    raise ValueError("Provide either connection_id or connection")


def _default_port(db_type: str) -> int:
    return {"postgres": 5432, "mysql": 3306, "mongo": 27017}.get(db_type, 0)


async def run_sync(connection_id: Optional[str], inline: Optional[StoreConnection],
                   kind: str, since: Optional[str] = None, limit: Optional[int] = None) -> dict:
    conn = resolved_connection(connection_id, inline)
    store_id = conn.get("store_id") or "default_store"

    from .extract import extract

    extracted = await extract(conn, kind, since=since, limit=limit)
    payloads: list[dict] = []
    errors: list[str] = []
    if kind == "products":
        for row in extracted:
            try:
                payloads.append(map_product(row, (conn.get("mapping") or {}).get("products") or {}, store_id))
            except Exception as exc:  # noqa: BLE001
                errors.append(str(exc))
        result = await gateway_client.push_products(store_id, payloads)
    elif kind == "orders":
        for row in extracted:
            try:
                payloads.append(map_order(row, (conn.get("mapping") or {}).get("orders") or {}, store_id))
            except Exception as exc:  # noqa: BLE001
                errors.append(str(exc))
        result = await gateway_client.push_orders(store_id, payloads)
    elif kind == "customers":
        for row in extracted:
            try:
                payloads.append(map_customer(row, (conn.get("mapping") or {}).get("customers") or {}, store_id))
            except Exception as exc:  # noqa: BLE001
                errors.append(str(exc))
        result = await gateway_client.push_customers(store_id, payloads)
    elif kind == "sales":
        payloads = map_sales_per_product(extracted, (conn.get("mapping") or {}).get("sales") or {}, store_id)
        result = await gateway_client.push_product_sales(store_id, payloads)
    elif kind == "order_items":
        for row in extracted:
            try:
                payloads.append(map_order_item(row, (conn.get("mapping") or {}).get("sales") or {}, store_id))
            except Exception as exc:  # noqa: BLE001
                errors.append(str(exc))
        result = await gateway_client.push_order_items(store_id, payloads)
    else:
        raise ValueError(f"Unsupported sync kind: {kind}")

    # Re-surface gateway push failures as sync errors so the status reflects it.
    if not result.get("success"):
        details = result.get("gateway_error") or result.get("error") or result.get("body")
        errors.append(f"gateway rejected push: {details}")

    return {
        "success": result.get("success", False) and not errors,
        "kind": kind,
        "connection_id": connection_id,
        "store_id": store_id,
        "count": len(payloads),
        "errors": errors,
        "synced_at": "now",
    }