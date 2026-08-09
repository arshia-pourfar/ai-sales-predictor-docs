"""Normalize arbitrary customer DB rows into the unified platform format.

Every customer store may use different table/column names. The mapper applies
the configured mapping (or engine-specific defaults) and produces the uniform
records expected by the gateway.
"""

import logging
from typing import Any, Optional

logger = logging.getLogger(__name__)


def resolve_mapping(table_map: Optional[dict], default_table: str) -> dict:
    """Merge a user-supplied mapping with engine defaults.

    table_map is a dict (usually from a SyncMapping schema dumped to dict).
    default is a dict of sane defaults for the given engine.
    """
    out = dict(default)
    if table_map:
        for key in ("table", "id_field", "name_field", "email_field", "price_field", "category_field",
                    "category_table", "category_name_field",
                    "region_table", "region_field", "region_join_field",
                    "order_table", "order_id_field", "order_customer_field", "order_date_field",
                    "product_table", "product_name_field", "product_price_field",
                    "image_field", "stock_field", "description_field",
                    "customer_field", "total_field", "date_field", "status_field",
                    "product_id_field", "quantity_field"):
            if table_map.get(key):
                out[key] = table_map[key]
    return out


def map_product(row: dict, m: dict, store_id: str) -> dict:
    """Convert one customer-DB product row into the unified format."""
    price = _to_float(row.get(m.get("price_field", "price")))

    stock_raw = row.get(m.get("stock_field", "stock"))
    stock: Any = None
    if stock_raw is not None:
        if isinstance(stock_raw, bool):
            stock = stock_raw
        else:
            stock = _to_float(stock_raw)

    return {
        "external_id": str(row.get(m.get("id_field", "id") or "id", "")),
        "name": str(row.get(m.get("name_field", "name") or "name", "") or ""),
        "price": price or 0.0,
        "category": str(row.get(m.get("category_field", "category"), "") or "") or None,
        "image_url": str(row.get(m.get("image_field", "image_url") or "", "") or "") or None,
        "description": str(row.get(m.get("description_field", "description") or "") or "") or None,
        "stock": stock,
        "store_id": store_id,
    }


def map_order(row: dict, m: dict, store_id: str) -> dict:
    """Convert a customer order row into the unified Order format."""
    return {
        "external_order_id": str(row.get(m.get("id_field", "id") or "id", "")),
        "customer_id": str(row.get(m.get("customer_field", "customer_id") or "", "") or "") or None,
        "total_amount": _to_float(row.get(m.get("total_field", "total") or "")) or 0.0,
        "status": str(row.get("_status", "") or "") or None,
        "created_at": _iso_date(row.get(m.get("date_field", "created_at") or "")),
        "store_id": store_id,
    }


def map_customer(row: dict, m: dict, store_id: str) -> dict:
    """Convert a customer row into the unified customer format."""
    region_raw = row.get("_region")
    if region_raw is None and m.get("region_field"):
        region_raw = row.get(m["region_field"])
    return {
        "external_customer_id": str(row.get(m.get("id_field", "id") or "id", "")),
        "email": str(row.get(m.get("email_field", "email") or "email", "") or "") or None,
        "name": str(row.get(m.get("name_field", "name") or "name", "") or "") or None,
        "region": str(region_raw or "") or None,
        "created_at": _to_date(row.get(m.get("date_field", "created_at") or "")),
        "store_id": store_id,
    }


def map_order_item(row: dict, m: dict, store_id: str) -> dict:
    """Convert one raw order-item line into the unified format."""
    try:
        quantity = int(float(row.get("_quantity") or 0))
    except (TypeError, ValueError):
        quantity = 0
    try:
        unit_price = float(row.get("_unit_price") or 0)
    except (TypeError, ValueError):
        unit_price = 0.0
    return {
        "external_order_id": str(row.get("_order_id") or ""),
        "customer_id": str(row.get("_customer_id") or "") or None,
        "external_product_id": str(row.get("_product_id") or ""),
        "product_name": str(row.get("_product_name") or "") or "",
        "quantity": quantity,
        "unit_price": round(unit_price, 2),
        "order_date": _iso_date(row.get("_order_date")),
        "store_id": store_id,
    }


def map_sales_per_product(rows: list[dict], m: dict, store_id: str) -> list[dict]:
    """Convert raw sales aggregation rows into gateway payloads.

    Expected keys per row (normalized by the connectors):
        {<product_id_field>: id, "_sold": n, "_revenue": n}
    """
    pid_key = m.get("product_id_field", "productId") or "productId"
    out = []
    for row in rows:
        product_id = row.get(pid_key) or row.get("product_id") or row.get("_id")
        sold = row.get("_sold", 0)
        try:
            sold = int(float(sold))
        except (TypeError, ValueError):
            sold = 0
        revenue = row.get("_revenue")
        try:
            revenue = round(float(revenue), 2) if revenue is not None else None
        except (TypeError, ValueError):
            revenue = None
        out.append({
            "external_id": str(product_id or ""),
            "sold_count": sold,
            "revenue": revenue,
            "store_id": store_id,
        })
    return out


def _to_float(value: Any) -> Optional[float]:
    try:
        if value is None:
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _to_date(value: Any) -> Optional[str]:
    if value is None:
        return None
    return str(value)


def _iso_date(value: Any) -> str:
    if value is None:
        return ""
    return str(value)