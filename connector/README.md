# AI Sales Connector

A production-oriented microservice that connects to customer store databases
(PostgreSQL / MySQL / MongoDB), extracts products, orders and customers, and
syncs them into the AI Sales Predictor platform gateway for ML training and
recommendations.

```
Customer Database ──▶ Store Connector (port 7000) ──▶ Gateway (port 3000) ──▶ AI Engine (port 8000)

     PostgreSQL          FastAPI + connectors          Prisma sync endpoints
     MySQL                                                       │
     MongoDB                                                     ▼
                                                          AI database
                                                               │
                                                               ▼
                                                      AI Engine / ML
```

## Architecture

| Layer | What it does |
|---|---|
| `app/connectors/` | Read-only DB adapters (PostgreSQL, MySQL, MongoDB) |
| `app/services/` | AES-GCM encryption, connection testing, field mapping |
| `app/sync/` | Extraction → normalization → push to gateway orchestration |
| `app/routes/` | HTTP API (`/api/connect`, `/api/sync/*`, `/health`) |
| `app/scheduler.py` | APScheduler background sync every N seconds |

### Security

- Customer DB passwords are **never stored in plain text**. They are encrypted
  with **AES-256-GCM** (`app/services/encryption.py`) using `ENCRYPTION_KEY`
  (base64 32-byte key) before being persisted in the registry table
  `store_connections`.
- Passwords are decrypted only transiently, in-memory, when opening a
  connection to the customer database.
- The gateway authenticates connector HTTP calls via the shared
  `CONNECTOR_API_KEY` header (`X-Connector-Key`).

## Quick start (Docker)

```bash
# From the repository root
docker compose up --build
```

Compose starts: `postgres`, `gateway` (:3000), `engine` (:8000) and the new
`connector` (:7000).

Check the service:

```bash
curl http://localhost:7000/health
# {"status":"ok","service":"AI Sales Connector","version":"1.0.0"}
```

## Local development

```bash
cd connector
pip install -r requirements.txt
cp .env.example .env

# generate a real encryption key (base64 32 bytes)
python -c "import base64,os; print(base64.b64encode(os.urandom(32)).decode())"
# paste it into ENCRYPTION_KEY in .env

uvicorn app.main:app --host 0.0.0.0 --port 7000 --reload
```

## Configuration (`.env`)

| Variable | Description | Default |
|---|---|---|
| `AI_DATABASE_URL` | Connector registry DB (must match gateway) | `postgresql://...ai_sales` |
| `GATEWAY_URL` | Gateway base URL | `http://gateway:3000` |
| `CONNECTOR_API_KEY` | Shared secret (must match gateway's) | `connector-dev-key` |
| `ENCRYPTION_KEY` | base64 32-byte AES key | required in prod |
| `SYNC_ENABLED` | Enable background worker | `true` |
| `SYNC_INTERVAL_SECONDS` | APScheduler interval (>= 60) | `1800` |

## API

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Liveness |
| POST | `/api/connect` | Test + save a DB connection (encrypts password) |
| GET | `/api/connect/status` | List saved connections + last sync state |
| POST | `/api/sync/products` | Sync products for a connection |
| POST | `/api/sync/orders` | Sync orders for a connection |
| POST | `/api/sync/customers` | Sync customers for a connection |
| POST | `/api/sync/all` | Sync products + orders + customers |

Every `/api/sync/*` request accepts either:
- `connection_id` — sync a previously saved connection, **or**
- `connection` — inline connection payload (with mapping).

### Example connection configuration

```json
{
  "database_type": "postgres",
  "host": "localhost",
  "port": 5432,
  "database_name": "shop",
  "username": "shop_user",
  "password": "secret",
  "store_id": "store_acme",
  "name": "Acme Shop",
  "mapping": {
    "products": {
      "table": "products", "id_field": "id", "name_field": "name",
      "price_field": "price", "category_field": "category",
      "image_field": "image_url", "stock_field": "stock"
    },
    "orders": {
      "table": "orders", "id_field": "id",
      "customer_field": "customer_id", "total_field": "total",
      "date_field": "created_at"
    },
    "customers": {
      "table": "customers", "id_field": "id",
      "email_field": "email", "name_field": "name"
    }
  }
}
```

Stores with different schemas just change the `mapping` (e.g. `items.name`,
`catalog.product_name`). Unmapped values fall back to engine defaults.

### Trigger a manual sync

```bash
curl -X POST http://localhost:7000/api/sync/all \
  -H "Content-Type: application/json" \
  -d '{"connection_id": "<saved-connection-id>"}'
```

## Gateway integration

The connector pushes normalized records to:

| Endpoint | Table |
|---|---|
| `POST /api/v1/store/products/sync` | `StoreProduct` |
| `POST /api/v1/store/orders/sync` | `OrderEvent` (and labels purchase sessions) |
| `POST /api/v1/store/customers/sync` | `CustomerProfile` |
| `POST /api/v1/store/connections` | `StoreConnection` (metadata only) |

These endpoints require the `X-Connector-Key: <CONNECTOR_API_KEY>` header.

## Testing

```bash
cd connector
python -m pytest -q            # if tests are added
python -c "from app.main import app"   # import sanity check
curl -s http://127.0.0.1:7000/health
```

Full integration check (local):

```bash
# 1. Save a connection
curl -X POST localhost:7000/api/connect -H 'Content-Type: application/json' \
  -d '{"database_type":"postgres","host":"localhost","port":5432,"database_name":"shop","username":"shop_user","password":"secret"}'

# 2. Sync everything for it
curl -X POST localhost:7000/api/sync/all -H 'Content-Type: application/json' \
  -d '{"connection_id":"<id from step 1>"}'
```

## Notes on multi-tenant

The platform is store-agnostic. Each connected store:

- has its **own database** (a separate `store_id`)
- is stored as a separate row in registry `store_connections`
- syncs into its own `StoreProduct` / `OrderEvent` / `CustomerProfile` records
- shares the **same AI database** schema (all rows carry `storeId`)

No store frontend is part of this service.