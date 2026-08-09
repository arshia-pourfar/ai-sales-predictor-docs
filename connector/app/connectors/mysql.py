"""MySQL connector — reads product/customer/order data from a customer DB."""

import logging
from typing import Optional

logger = logging.getLogger(__name__)


class MySQLConnector:
    engine = "mysql"

    def __init__(self, connection, pool) -> None:
        self.connection = connection
        self.pool = pool

    @classmethod
    async def connect(cls, connection: dict, mapping: dict) -> "MySQLConnector":
        import aiomysql

        pool = await aiomysql.create_pool(
            host=connection.get("host"),
            port=int(connection.get("port", 3306)),
            user=connection.get("username", ""),
            password=connection.get("password", ""),
            db=connection.get("database") or connection.get("database_name"),
            autocommit=True,
            minsize=0,
            maxsize=5,
        )
        instance = cls(connection, pool)
        instance.set_mapping(mapping)
        return instance

    def set_mapping(self, mapping: dict) -> None:
        self.mapping = mapping or {}
        self._pmap = self.mapping.get("products") or {}
        self._omap = self.mapping.get("orders") or {}
        self._cmap = self.mapping.get("customers") or {}
        self._smap = self.mapping.get("sales") or {}

    async def _query(self, sql: str) -> list[dict]:
        async with self.pool.acquire() as conn:
            async with conn.cursor() as cur:
                await cur.execute(sql)
                rows = await cur.fetchall()
                if not rows:
                    return []
                cols = [d[0] for d in cur.description]
                return [dict(zip(cols, r)) for r in rows]

    async def fetch_products(self, limit: Optional[int] = None) -> list[dict]:
        m = self._pmap
        cols = [m.get("id_field", "id"), m.get("name_field", "name"),
                m.get("price_field", "price"), m.get("category_field", "category"),
                m.get("image_field", "image_url"), m.get("stock_field", "stock"),
                m.get("description_field", "description")]
        sql = f"SELECT {', '.join('`'+c+'`' for c in cols)} FROM `{m.get('table', 'products')}`"
        if limit:
            sql += f" LIMIT {int(limit)}"
        try:
            return await self._query(sql)
        except Exception as exc:
            raise RuntimeError(f"mysql products query failed: {exc}") from exc

    async def fetch_orders(self, since: Optional[str] = None, limit: Optional[int] = None) -> list[dict]:
        m = self._omap or self._pmap
        cols = [m.get("id_field", "id"), m.get("customer_field", "customer_id"),
                m.get("total_field", "total"), m.get("date_field", "created_at")]
        status_field = m.get("status_field") or "status"
        sql = f"SELECT {', '.join('`'+c+'`' for c in cols)}, `{status_field}` AS `_status` FROM `{m.get('table', 'orders')}`"
        if since:
            sql += f" WHERE `{m.get('date_field', 'created_at')}` >= %s"
        if limit:
            sql += f" LIMIT {int(limit)}"
        try:
            async with self.pool.acquire() as conn:
                async with conn.cursor() as cur:
                    await cur.execute(sql, (since,) if since else None)
                    rows = await cur.fetchall()
                    if not rows:
                        return []
                    dcols = [d[0] for d in cur.description]
                    return [dict(zip(dcols, r)) for r in rows]
        except Exception as exc:
            raise RuntimeError(f"mysql orders query failed: {exc}") from exc

    async def fetch_customers(self, limit: Optional[int] = None) -> list[dict]:
        m = self._cmap or self._pmap
        cols = [m.get("id_field", "id"), m.get("email_field", "email"),
                m.get("name_field", "name")]
        sql = f"SELECT {', '.join('`'+c+'`' for c in cols)} FROM `{m.get('table', 'customers')}`"
        if limit:
            sql += f" LIMIT {int(limit)}"
        try:
            return await self._query(sql)
        except Exception as exc:
            raise RuntimeError(f"mysql customers query failed: {exc}") from exc

    async def fetch_sales(self, limit: Optional[int] = None) -> list[dict]:
        m = self._smap
        table = m.get("table")
        if not table:
            return []
        pid = m.get("product_id_field", "productId") or "productId"
        qty = m.get("quantity_field", "quantity") or "quantity"

        if m.get("price_field"):
            price_expr = f"`{m['price_field']}`"
        elif m.get("product_table") and m.get("product_price_field"):
            ptable = m["product_table"]
            pprice = m["product_price_field"]
            price_expr = f'(SELECT `{pprice}` FROM `{ptable}` p WHERE CAST(p.id AS CHAR) = CAST(`{table}`.`{pid}` AS CHAR))'
        else:
            price_expr = "0"

        sql = (
            f'SELECT `{pid}` AS `{pid}`, SUM(`{qty}`) AS _sold, '
            f'SUM(`{qty}` * COALESCE({price_expr}, 0)) AS _revenue '
            f'FROM `{table}` GROUP BY `{pid}`'
        )
        if limit:
            sql += f" LIMIT {int(limit)}"
        try:
            return await self._query(sql)
        except Exception as exc:
            raise RuntimeError(f"mysql sales query failed: {exc}") from exc

    async def close(self) -> None:
        if self.pool is not None:
            self.pool.close()
            await self.pool.wait_closed()

    async def healthcheck(self) -> bool:
        rows = await self._query("SELECT 1 AS ok")
        return bool(rows)