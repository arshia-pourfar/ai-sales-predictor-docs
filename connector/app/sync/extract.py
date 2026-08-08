"""Extraction — open the connector for a resolved connection and read rows."""

import logging
from typing import Optional

from ..connectors.mongo import MongoConnector
from ..connectors.mysql import MySQLConnector
from ..connectors.postgres import PostgresConnector

logger = logging.getLogger(__name__)


async def extract(conn: dict, kind: str, since: Optional[str] = None,
                  limit: Optional[int] = None) -> list[dict]:
    db_type = conn.get("database_type")
    if db_type == "postgres":
        connector = await PostgresConnector.connect(conn, conn.get("mapping") or {})
    elif db_type == "mysql":
        connector = await MySQLConnector.connect(conn, conn.get("mapping") or {})
    elif db_type == "mongo":
        connector = await MongoConnector.connect(conn, conn.get("mapping") or {})
    else:
        raise ValueError(f"Unsupported database_type: {db_type}")

    try:
        if kind == "products":
            return await connector.fetch_products(limit=limit)
        if kind == "orders":
            return await connector.fetch_orders(since=since, limit=limit)
        if kind == "customers":
            return await connector.fetch_customers(limit=limit)
        if kind == "sales":
            return await connector.fetch_sales(limit=limit)
        if kind == "order_items":
            return await connector.fetch_order_items(limit=limit)
        raise ValueError(f"Unsupported kind: {kind}")
    finally:
        await connector.close()