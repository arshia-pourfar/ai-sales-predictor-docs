"""Base connector interface for reading data from a customer database.

Connectors are READ-ONLY: they extract raw product/customer/order rows from the
customer's own database and normalize them via the mapper into the unified
format the gateway understands. They never write to the customer DB.
"""

import logging
from abc import ABC
from typing import Any, Optional

logger = logging.getLogger(__name__)


class BaseConnector(ABC):
    engine: str = "base"

    def __init__(self, conn) -> None:
        # `conn` is a parsed StoreConnection (decrypted client).
        self.conn = conn
        self._table_map: dict = {}

    def set_mapping(self, mapping: dict) -> None:
        self._table_map = mapping or {}

    async def fetch_products(self, limit: Optional[int] = None) -> list[dict]:
        raise NotImplementedError

    async def fetch_orders(self, since: Optional[str] = None, limit: Optional[int] = None) -> list[dict]:
        raise NotImplementedError

    async def fetch_customers(self, limit: Optional[int] = None) -> list[dict]:
        raise NotImplementedError

    async def close(self) -> None:
        pass

    async def healthcheck(self) -> bool:
        """A simple connectivity probe; derived connectors override."""
        return True