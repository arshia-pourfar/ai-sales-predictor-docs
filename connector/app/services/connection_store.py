"""High-level registry operations for saved store connections."""

import datetime
import logging
from typing import Any, Optional

from ..database import StoreConnectionRecord, db_session
from .encryption import encryption_service

logger = logging.getLogger(__name__)

DEFAULT_PRODUCT_MAPPING = {
    "table": "products",
    "id_field": "id",
    "name_field": "name",
    "price_field": "price",
    "category_field": "category",
    "image_field": "image_url",
    "stock_field": "stock",
    "description_field": "description",
}


def _default_mapping(database_type: str) -> dict:
    table = "products"
    id_f = "id"
    name_f = "name"
    if database_type == "mongo":
        table = "products"
    return {
        "products": {
            "table": table,
            "id_field": id_f,
            "name_field": name_f,
            "price_field": "price",
            "category_field": "category",
            "image_field": "image_url",
            "stock_field": "stock",
            "description_field": "description",
        },
        "orders": {
            "table": "orders",
            "id_field": "id",
            "customer_field": "customer_id",
            "total_field": "total",
            "date_field": "created_at",
        },
        "customers": {"default_names_deprecated": True},
    }


def save_connection(
    database_type: str,
    host: str,
    port: int,
    database_name: str,
    username: str,
    password: str,
    store_id: str = "",
    name: str = "",
    mapping: Optional[dict] = None,
) -> StoreConnectionRecord:
    encrypted = encryption_service.encrypt(password)
    with db_session() as session:
        record = StoreConnectionRecord(
            database_type=database_type,
            host=host,
            port=port or _default_port(database_type),
            database_name=database_name or "",
            username=username or "",
            encrypted_password=encrypted,
            store_id=store_id or "",
            name=name or f"{host}:{port}",
            mapping=mapping or _default_mapping(database_type),
        )
        session.add(record)
        session.commit()
        session.refresh(record)
        return record


def _default_port(database_type: str) -> int:
    return {"postgres": 5432, "mysql": 3306, "mongo": 27017}.get(database_type, 0)


def get_connection(connection_id: str) -> Optional[StoreConnectionRecord]:
    with db_session() as session:
        return session.get(StoreConnectionRecord, connection_id)


def list_connections() -> list[StoreConnectionRecord]:
    with db_session() as session:
        return session.query(StoreConnectionRecord).order_by(StoreConnectionRecord.created_at.desc()).all()


def _set_sync_status(connection_id: str, status: str, error_message: str = "") -> None:
    with db_session() as session:
        record = session.get(StoreConnectionRecord, connection_id)
        if not record:
            return
        record.last_sync_status = status
        record.error_message = error_message or ""
        if status == "success":
            record.last_sync_at = datetime.now(timezone.utc)
        session.commit()


def delete_connection(connection_id: str) -> bool:
    with db_session() as session:
        record = session.get(StoreConnectionRecord, connection_id)
        if not record:
            return False
        session.delete(record)
        session.commit()
        return True