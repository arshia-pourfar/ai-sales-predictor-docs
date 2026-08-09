"""MongoDB connector — reads documents from customer collections as rows."""

import logging
from typing import Optional

logger = logging.getLogger(__name__)


def _get_path(doc: dict, path) -> str | None:
    if path is None:
        return None
    parts = str(path).split(".")
    cur: dict = doc
    for part in parts:
        if not isinstance(cur, dict) or part not in cur:
            return None
        cur = cur[part]
    return str(cur) if cur is not None else None


class MongoConnector:
    engine = "mongo"

    def __init__(self, connection, client) -> None:
        self.connection = connection
        self.client = client
        self._db = None

    @classmethod
    async def connect(cls, connection: dict, mapping: dict) -> "MongoConnector":
        from motor.motor_asyncio import AsyncIOMotorClient

        dbname = connection.get("database") or connection.get("database_name") or "shop"
        client = AsyncIOMotorClient(
            _uri(connection),
            serverSelectionTimeoutMS=int(connection.get("timeout", 10)) * 1000,
        )
        instance = cls(connection, client)
        instance._db = client.get_database(dbname)
        instance.set_mapping(mapping)
        return instance

    def set_mapping(self, mapping: dict) -> None:
        self.mapping = mapping or {}
        self._pmap = self.mapping.get("products") or {}
        self._omap = self.mapping.get("orders") or {}
        self._cmap = self.mapping.get("customers") or {}
        self._smap = self.mapping.get("sales") or {}

    async def fetch_products(self, limit: Optional[int] = None) -> list[dict]:
        m = self._pmap
        col = self._db[m.get("table", "products")]
        out = []
        cursor = col.find()
        if limit:
            cursor = cursor.limit(int(limit))
        async for doc in cursor:
            out.append({
                str(m.get("id_field", "id") or "id"): _get_path(doc, m.get("id_field", "id")),
                str(m.get("name_field", "name") or "name"): _get_path(doc, m.get("name_field", "name")),
                str(m.get("price_field", "price") or "price"): _get_path(doc, m.get("price_field", "price")),
                str(m.get("category_field", "category") or "category"): _get_path(doc, m.get("category_field", "category")),
                str(m.get("image_field", "image_url") or "image_url"): _get_path(doc, m.get("image_field", "image_url")),
                str(m.get("stock_field", "stock") or "stock"): _get_path(doc, m.get("stock_field", "stock")),
                str(m.get("description_field", "description") or "description"): _get_path(doc, m.get("description_field", "description")),
            })
        return out

    async def fetch_orders(self, since: Optional[str] = None, limit: Optional[int] = None) -> list[dict]:
        m = self._omap or self._pmap
        col = self._db[m.get("table", "orders")]
        out = []
        cursor = col.find()
        if limit:
            cursor = cursor.limit(int(limit))
        async for doc in cursor:
            out.append({
                str(m.get("id_field", "id") or "id"): _get_path(doc, m.get("id_field", "id")),
                str(m.get("customer_field", "customer_id") or "customer_id"): _get_path(doc, m.get("customer_field", "customer_id")),
                str(m.get("total_field", "total") or "total"): _get_path(doc, m.get("total_field", "total")),
                str(m.get("date_field", "created_at") or "created_at"): _get_path(doc, m.get("date_field", "created_at")),
                "_status": _get_path(doc, m.get("status_field", "status")),
            })
        return out

    async def fetch_customers(self, limit: Optional[int] = None) -> list[dict]:
        m = self._cmap or self._pmap
        col = self._db[m.get("table", "customers")]
        out = []
        cursor = col.find()
        if limit:
            cursor = cursor.limit(int(limit))
        async for doc in cursor:
            out.append({
                str(m.get("id_field", "id") or "id"): _get_path(doc, m.get("id_field", "id")),
                str(m.get("email_field", "email") or "email"): _get_path(doc, m.get("email_field", "email")),
                str(m.get("name_field", "name") or "name"): _get_path(doc, m.get("name_field", "name")),
            })
        return out

    async def fetch_sales(self, limit: Optional[int] = None) -> list[dict]:
        """Aggregate per-product sold quantities via MongoDB aggregation."""
        m = self._smap
        collection = m.get("table")
        if not collection:
            return []
        pid = m.get("product_id_field", "productId") or "productId"
        qty = m.get("quantity_field", "quantity") or "quantity"
        price = m.get("field_price_placeholder", None)  # optional per-line price
        group: dict = {"_id": f"${pid}"}
        group["_sold"] = {"$sum": f"${qty}"}
        if price:
            group["_revenue"] = {"$sum": {"$multiply": [f"${qty}", {"$ifNull": [f"${price}", 0]}]}}
        pipeline = [{"$group": group}, {"$sort": {"_sold": -1}}]
        if limit:
            pipeline.append({"$limit": int(limit)})
        cursor = self._db[collection].aggregate(pipeline)
        out = []
        async for doc in cursor:
            out.append({pid: str(doc["_id"]), "_sold": doc.get("_sold", 0), "_revenue": doc.get("_revenue")})
        return out

    async def close(self) -> None:
        if self.client is not None:
            self.client.close()

    async def healthcheck(self) -> bool:
        info = await self.client.server_info()
        return bool(info)


def _uri(connection: dict) -> str:
    auth = ""
    if connection.get("username"):
        auth = f"{connection.get('username')}:{connection.get('password','')}@"
    return f"mongodb://{auth}{connection.get('host')}:{connection.get('port', 27017)}"