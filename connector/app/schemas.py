"""Pydantic schemas for the connector API."""

from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator

DatabaseType = Literal["postgres", "mysql", "mongo"]


class ColumnMapping(BaseModel):
    """Column mapping for a single entity. All values are optional so the
    connector falls back to sensible defaults per database engine.

    Example product mapping:
        {"table": "items", "id": "item_id", "name": "title",
         "price": "cost", "category": "category", "image": "thumbnail",
         "stock": "stock", "description": "description"}
    """

    table: Optional[str] = None
    id_field: Optional[str] = None
    name_field: Optional[str] = None
    price_field: Optional[str] = None
    category_field: Optional[str] = None
    image_field: Optional[str] = None
    stock_field: Optional[str] = None
    description_field: Optional[str] = None


class OrderMapping(BaseModel):
    table: Optional[str] = None
    id_field: Optional[str] = None
    customer_field: Optional[str] = None
    total_field: Optional[str] = None
    date_field: Optional[str] = None
    product_id_field: Optional[str] = None
    quantity_field: Optional[str] = None


class SalesMapping(BaseModel):
    """Per-store line-item sales read for "best sellers".

    Defaults target the myShop demo schema (OrderItem) but every field can be
    overridden per store via `mapping.sales`.
    """

    table: Optional[str] = None
    order_id_field: Optional[str] = None
    product_id_field: Optional[str] = None
    quantity_field: Optional[str] = None
    # Optional join into the product table to pull price for revenue.
    product_table: Optional[str] = None
    product_price_field: Optional[str] = None


class SyncMapping(BaseModel):
    """Where each entity lives and which columns to read."""

    products: Optional[ColumnMapping] = Field(default_factory=ColumnMapping)
    customers: Optional[ColumnMapping] = Field(default_factory=ColumnMapping)
    orders: Optional[OrderMapping] = Field(default_factory=OrderMapping)
    sales: Optional[SalesMapping] = None


class StoreConnection(BaseModel):
    """Credentials / location of a customer database."""

    database_type: DatabaseType = "postgres"
    host: str = Field(..., min_length=1)
    port: Optional[int] = None
    database_name: Optional[str] = None
    username: Optional[str] = None
    password: str = Field(..., min_length=1)
    # Unique slug for the store/tenant this connection belongs to.
    store_id: Optional[str] = None
    name: Optional[str] = None
    mapping: Optional[SyncMapping] = None
    is_active: bool = True

    @field_validator("database_name")
    @classmethod
    def fix_database_name(cls, v: Optional[str]) -> Optional[str]:
        return v or None


class ConnectResponse(BaseModel):
    success: bool
    message: str
    connection_id: Optional[str] = None
    details: dict[str, Any] = Field(default_factory=dict)


class StatusItem(BaseModel):
    id: str
    name: str
    store_id: str
    database_type: str
    host: str
    port: int
    database_name: str
    is_active: bool
    last_sync_status: str
    last_sync_at: Optional[str] = None
    error_message: str = ""


class ConnectStatusResponse(BaseModel):
    connections: list[StatusItem]


class SyncProduct(BaseModel):
    external_id: str
    name: str
    price: float
    category: Optional[str] = None
    image_url: Optional[str] = None
    stock: Optional[Any] = None


class SyncOrder(BaseModel):
    external_order_id: str
    customer_id: Optional[str] = None
    products: list[dict[str, Any]] = Field(default_factory=list)
    total_amount: float
    created_at: str


class SyncCustomer(BaseModel):
    external_customer_id: str
    email: Optional[str] = None
    name: Optional[str] = None
    created_at: Optional[str] = None
    purchase_count: Optional[int] = 0


class SyncRequest(BaseModel):
    connection_id: Optional[str] = None
    connection: Optional[StoreConnection] = None
    # Optional filter for incremental syncs.
    since: Optional[str] = None
    limit: Optional[int] = None


class SyncResponse(BaseModel):
    success: bool
    kind: str
    connection_id: str
    store_id: str
    count: int
    errors: list[str] = Field(default_factory=list)
    synced_at: str