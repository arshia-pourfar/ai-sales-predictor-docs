"""HTTP client that pushes synced data into the gateway.

The connector is only a data pipeline: it reads from the customer database and
forwards normalized records to the gateway, which persists them.
"""

import logging
from typing import Any, Optional

import httpx

from ..config import settings

logger = logging.getLogger(__name__)


class GatewayClient:
    def __init__(self, base_url: str | None = None, api_key: str | None = None) -> None:
        self.base_url = (base_url or settings.gateway_url).rstrip("/")
        self.api_key = api_key or settings.connector_api_key

    def _headers(self) -> dict:
        return {"X-Connector-Key": self.api_key, "Content-Type": "application/json"}

    async def push_products(self, store_id: str, products: list[dict]) -> dict:
        return await self._post("/api/v1/store/products/sync", {"store_id": store_id, "products": products})

    async def push_orders(self, store_id: str, orders: list[dict]) -> dict:
        return await self._post("/api/v1/store/orders/sync", {"store_id": store_id, "orders": orders})

    async def push_customers(self, store_id: str, customers: list[dict]) -> dict:
        return await self._post("/api/v1/store/customers/sync", {"store_id": store_id, "customers": customers})

    async def push_order_items(self, store_id: str, items: list[dict]) -> dict:
        return await self._post("/api/v1/store/order-items/sync", {"store_id": store_id, "items": items})

    async def push_product_sales(self, store_id: str, sales: list[dict]) -> dict:
        return await self._post("/api/v1/store/products/sales", {"store_id": store_id, "sales": sales})

    async def register_connection(self, connection: dict) -> dict:
        """Tell the gateway the metadata of a saved connection."""
        return await self._post("/api/v1/store/connections", connection)

    async def _post(self, path: str, payload: dict) -> dict:
        url = f"{self.base_url}{path}"
        try:
            async with httpx.AsyncClient(timeout=30) as client:
                resp = await client.post(url, json=payload, headers=self._headers())
                body: Any = {}
                try:
                    body = resp.json()
                except Exception:  # noqa: BLE001
                    body = {"raw": resp.text[:200]}
                if resp.status_code >= 400:
                    logger.error("Gateway push to %s failed: %s %s", path, resp.status_code, body)
                    return {"success": False, "status": resp.status_code, "gateway_error": body}
                return {"success": True, "status": resp.status_code, "body": body}
        except Exception as exc:  # noqa: BLE001
            logger.error("Gateway %s unreachable: %s", path, exc)
            return {"success": False, "error": str(exc)}


gateway_client = GatewayClient()