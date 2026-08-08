"""Customer synchronization API."""

from typing import Optional

from ..schemas import StoreConnection
from .runner import run_sync


async def sync_customers(connection_id: Optional[str] = None,
                         connection: Optional[StoreConnection] = None,
                         since: Optional[str] = None,
                         limit: Optional[int] = None) -> dict:
    return await run_sync(connection_id, connection, "customers", since=since, limit=limit)