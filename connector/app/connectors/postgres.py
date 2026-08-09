"""PostgreSQL connector — reads product/customer/order data from a customer DB."""

import logging
from typing import Any, Optional

logger = logging.getLogger(__name__)


class PostgresConnector:
    engine = "postgres"

    def __init__(self, connection: dict, client) -> None:
        self.connection = connection
        self.client = client

    @classmethod
    async def connect(cls, connection: dict, mapping: dict) -> "PostgresConnector":
        import asyncpg

        dsn = _dsn(connection)
        client = await asyncpg.connect(dsn, timeout=int(connection.get("timeout", 10)))
        instance = cls(connection, client)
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
        cat_field = m.get("category_field", "category")
        cols = [m.get("id_field", "id"), m.get("name_field", "name"),
                m.get("price_field", "price"), cat_field,
                m.get("image_field", "image_url"), m.get("stock_field", "stock"),
                m.get("description_field", "description")]
        q = f"SELECT {', '.join(f'\"{c}\"' for c in cols)} FROM \"{m.get('table', 'products')}\""
        if limit:
            q += f" LIMIT {int(limit)}"
        try:
            rows = await self.client.fetch(q)
        except Exception as exc:
            raise RuntimeError(f"postgres products query failed: {exc}") from exc

        output = [dict(r) for r in rows]

        # Resolve a numeric/foreign-key category id into its display name when a
        # category table is configured (category_table + category_name_field).
        cat_table = m.get("category_table")
        cat_name = m.get("category_name_field", "name")
        if cat_table:
            seen = {str(r.get(cat_field)) for r in output if r.get(cat_field) is not None}
            cat_map: dict[str, Any] = {}
            if seen:
                try:
                    cat_rows = await self.client.fetch(f'SELECT * FROM "{cat_table}"')
                    cat_map = {str(c.get("id")): str(c.get(cat_name, "") or "") for c in cat_rows}
                except Exception as exc:  # noqa: BLE001
                    logger.warning("postgres category resolve failed: %s", exc)
            for r in output:
                raw = r.get(cat_field)
                if raw is not None and str(raw) in cat_map:
                    r[cat_field] = cat_map[str(raw)]

        return output

    async def fetch_orders(self, since: Optional[str] = None, limit: Optional[int] = None) -> list[dict]:
        m = self._omap or self._pmap
        cols = [m.get("id_field", "id"), m.get("customer_field", "customer_id"),
                m.get("total_field", "total"), m.get("date_field", "created_at")]
        status_field = m.get("status_field") or "status"
        qcols = ', '.join(f'"{c}"' for c in cols)
        q = f"SELECT {qcols}, \"{status_field}\" AS _status FROM \"{m.get('table', 'orders')}\""
        args: list[Any] = []
        if since:
            q += f" WHERE \"{m.get('date_field', 'created_at')}\" >= $1"
            args.append(since)
        if limit:
            q += f" LIMIT {int(limit)}"
        try:
            rows = await self.client.fetch(q, *args) if args else await self.client.fetch(q)
        except Exception as exc:
            raise RuntimeError(f"postgres orders query failed: {exc}") from exc
        return [dict(r) for r in rows]

    async def fetch_customers(self, limit: Optional[int] = None) -> list[dict]:
        m = self._cmap or self._pmap
        cols = [m.get("id_field", "id"), m.get("email_field", "email"),
                m.get("name_field", "name")]
        table = m.get("table", "customers")
        q = f"SELECT {', '.join(f'\"{c}\"' for c in cols)} FROM \"{table}\""

        # Optionally join a region/city table (e.g. customer addresses) so the
        # dashboard can group customers by region.
        region_table = m.get("region_table")
        region_field = m.get("region_field", "city")
        if region_table:
            join_col = m.get("region_join_field", "userId")
            left_as = table
            q = (
                f'SELECT c."{cols[0]}", c."{cols[1]}", c."{cols[2]}", '
                f'r."{region_field}" AS _region '
                f'FROM "{table}" c '
                f'LEFT JOIN "{region_table}" r '
                f'ON CAST(r."{join_col}" AS TEXT) = CAST(c."{cols[0]}" AS TEXT) '
                f'GROUP BY c."{cols[0]}", c."{cols[1]}", c."{cols[2]}", r."{region_field}"'
            )
        if limit:
            q += f" LIMIT {int(limit)}"
        try:
            rows = await self.client.fetch(q)
        except Exception as exc:
            raise RuntimeError(f"postgres customers query failed: {exc}") from exc
        return [dict(r) for r in rows]

    async def fetch_sales(self, limit: Optional[int] = None) -> list[dict]:
        """Aggregate per-product sold quantities from the order-items table.

        Optional join into a product table (product_table / product_price_field)
        so revenue reflects the product's unit price.
        """
        m = self._smap
        table = m.get("table")
        if not table:
            return []
        pid = m.get("product_id_field", "productId") or "productId"
        qty = m.get("quantity_field", "quantity") or "quantity"

        price_expr = "NULL"
        if m.get("price_field"):
            price_expr = m["price_field"]
        elif m.get("product_table") and m.get("product_price_field"):
            ptable = m["product_table"]
            pprice = m["product_price_field"]
            price_expr = f'(SELECT "{pprice}" FROM "{ptable}" p WHERE CAST(p.id AS TEXT) = CAST("{table}"."{pid}" AS TEXT))'

        revenue_expr = f'COALESCE(("{qty}" * COALESCE({price_expr}, 0)), 0)'
        q = (
            f'SELECT "{pid}" AS "{pid}", SUM("{qty}") AS _sold, '
            f'SUM({revenue_expr}) AS _revenue '
            f'FROM "{table}" GROUP BY "{pid}"'
        )
        if limit:
            q += f" LIMIT {int(limit)}"
        try:
            rows = await self.client.fetch(q)
        except Exception as exc:
            raise RuntimeError(f"postgres sales query failed: {exc}") from exc
        return [dict(r) for r in rows]

    async def fetch_order_items(self, limit: Optional[int] = None) -> list[dict]:
        """Line-by-line order items joined to their order and product.

        Each row describes one purchased line: which customer, which product,
        how many, at what unit price — the raw material for customer and
        product-level insights (regions, best customers, share of orders).
        """
        m = self._smap
        table = m.get("table")
        if not table:
            return []
        pid = m.get("product_id_field", "productId") or "productId"
        qty = m.get("quantity_field", "quantity") or "quantity"
        oid = m.get("order_id_field", "orderId") or "orderId"

        order_table = m.get("order_table") or "Order"
        order_id_col = m.get("order_ref_field") or m.get("order_id_field", "orderId") or "orderId"
        order_cust_col = m.get("order_customer_field", "userId") or "userId"
        order_date_col = m.get("order_date_field", "createdAt") or "createdAt"

        ptable = m.get("product_table") or "Product"
        pfile_name = m.get("product_name_field", "name") or "name"
        pprice = m.get("product_price_field", "price") or "price"

        q = (
            f'SELECT oi."{oid}" AS _order_id, '
            f'oi."{pid}" AS _product_id, '
            f'oi."{qty}" AS _quantity, '
            f'o."{order_cust_col}" AS _customer_id, '
            f'o."{order_date_col}" AS _order_date, '
            f'p."{pfile_name}" AS _product_name, '
            f'p."{pprice}" AS _unit_price '
            f'FROM "{table}" oi '
            f'LEFT JOIN "{order_table}" o ON CAST(o."{order_id_col}" AS TEXT) = CAST(oi."{oid}" AS TEXT) '
            f'LEFT JOIN "{ptable}" p ON CAST(p.id AS TEXT) = CAST(oi."{pid}" AS TEXT)'
        )
        if limit:
            q += f" LIMIT {int(limit)}"
        try:
            rows = await self.client.fetch(q)
        except Exception as exc:
            raise RuntimeError(f"postgres order-items query failed: {exc}") from exc
        return [dict(r) for r in rows]

    async def close(self) -> None:
        if self.client is not None:
            await self.client.close()

    async def healthcheck(self) -> bool:
        v = await self.client.fetchval("SELECT 1")
        return v == 1


def _dsn(conn: dict) -> str:
    db = conn.get("database") or conn.get("database_name") or conn.get("username") or "postgres"
    return (
        f"postgresql://{conn.get('username', '')}:{conn.get('password', '')}"
        f"@{conn.get('host')}:{conn.get('port', 5432)}/{db}"
    )