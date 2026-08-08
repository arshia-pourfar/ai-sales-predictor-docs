# AI Sales Predictor

An AI-powered commerce intelligence platform that connects to **external online
stores**, collects user behavior through a lightweight SDK, analyzes customer
intent with Machine Learning, predicts purchase probability, and serves
personalized product recommendations.

> **Architecture rule:** the platform has **no built-in store**. External stores
> (custom, Shopify, WooCommerce, Magento, PostgreSQL/MySQL) are only data
> sources connected through connectors and APIs.

---

## System Architecture

```
ai-sales-platform/
├── gateway/      Next.js 16 + Prisma + PostgreSQL (dashboard, auth, SDK API, sync, webhooks) — :3000
├── engine/       FastAPI + scikit-learn (feature analysis, ML prediction, recommendations) — :8000
├── connector/    FastAPI microservice — connects to customer DBs (PostgreSQL/MySQL/MongoDB),
│                 tests & encrypts credentials, syncs products/orders/customers to the gateway — :7000
├── connectors/   Legacy TypeScript connector library (PostgreSQL, MySQL, Shopify, WooCommerce)
├── sdk/          Standalone browser tracker (ai-tracker.js)
├── docker-compose.yml
└── README.md
```

> **Connector service:** production data pipe for connected stores. See
> [`connector/README.md`](connector/README.md). Each customer store is a
> separate connection with its own `store_id`, own AES-encrypted credentials
> and own products/orders/customers — supporting 10+ independent stores.

### Data flow

```
Customer enters external store
        │
        ▼
SDK collects clicks / mouse / scroll / hover ──► POST /api/v1/behavior/collect (gateway)
        │
        ▼
Gateway saves session + feature vector ──► feature vector forwarded to AI Engine
        │
        ▼
Engine returns purchase_probability + intent (browsing / evaluating / ready_to_buy)
        │
        ▼
Gateway saves Prediction
        │
Customer buys ──► store webhook POST /api/v1/orders/create
        │
        ▼
Gateway links order to session → purchased = true → training sample for the model
```

### Store synchronization

```
External Store ──► Connector (connectors/) ──► Gateway ──► StoreProduct cache
                              └──────────────────► AI Engine
```

Products, customers and orders are normalized by the connectors and cached in
the gateway. A background scheduler (`gateway/src/instrumentation.ts`) runs
**every 15 minutes** for all active store configs with `autoSync` enabled, and a
manual sync is available from the dashboard.

---

## Prerequisites

- Docker & Docker Compose
- Node.js 18+ / npm (for local development)
- Python 3.10+ (for local engine development)

## Quick Start (Docker)

```bash
docker compose up --build
```

- Gateway: http://localhost:3000
- Engine: http://localhost:8000
- Postgres: `localhost:5432` (`admin` / `admin123`, database `ai_sales`)

The compose file only runs `postgres`, `gateway` and `engine`.

### Local development

```bash
# Gateway
cd gateway
npm install
cp .env.example .env
npx prisma generate && npx prisma db push
npm run dev            # :3000

# Engine
cd engine
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

---

## SDK

Install the tracker on any external store:

```html
<script src="https://your-gateway.com/sdk/ai-tracker.js"></script>
<script>
  new AITracker({
    apiKey: 'YOUR_API_KEY',
    apiUrl: 'https://your-gateway.com/api/v1'
  });
</script>
```

The SDK collects raw behavior signals only and sends the session payload via
`navigator.sendBeacon()` to `/api/v1/behavior/collect`. No ML runs on the client.

When a customer signs in, link them to the tracker so orders can be matched to
browsing sessions:

```js
AITracker.setUserId(customerKey);
```

See [`sdk/README.md`](sdk/README.md) for full options and payload reference.

---

## Connectors

`connectors/` is a TypeScript library that reads and normalizes data from
external stores. All connectors implement the same contract:

```ts
interface StoreConnector {
  connect(): Promise<void>;
  syncProducts(): Promise<ExternalProduct[]>;
  syncCustomers(): Promise<ExternalCustomer[]>;
  syncOrders(): Promise<ExternalOrder[]>;
  syncAll(): Promise<SyncResult>;
  disconnect(): Promise<void>;
}
```

```ts
import { createConnector } from './connectors';

const connector = createConnector('POSTGRES', {
  config: { host, database, username, password },
  map: { productsTable: 'products', productIdColumn: 'id' },
});

const products = await connector.syncProducts();
```

Implemented: `PostgresConnector`, `MySQLConnector`. Future-ready stubs:
`ShopifyConnector`, `WooCommerceConnector`.

---

## Dashboard

- **Overview** — total sessions, conversion rate, predictions, top products
- **Sessions** — all sessions, behavior timeline, purchase probability, auto-labeling
- **Analytics** — intent distribution, device distribution, behavior heatmap
- **Predictions** — AI predictions and confidence
- **Stores** — connected store configuration, sync status
- **API Keys** — generate SDK keys

### Auto-labeling

Sessions are labeled automatically:
- A session linked to an order (`orderId`) is a **purchase**.
- Sessions of the same customer that ended **before** the purchase are marked
  **browsing** (they did not convert).
- Labels are recomputed on the dashboard sessions page and stored persistently.

---

## API Reference

All public endpoints under `/api/v1`. SDK endpoints authenticate with an API key
(`X-API-Key` header or `api_key` in the body).

### SDK / behavior

| Method | Endpoint                          | Description                              |
|--------|-----------------------------------|------------------------------------------|
| POST   | `/api/v1/behavior/collect`        | Accept SDK session + behavior payload     |

### Predictions & recommendations

| Method | Endpoint                                          | Description                          |
|--------|---------------------------------------------------|--------------------------------------|
| POST   | `/api/v1/sales/predict`                           | Predict purchase probability for a session |
| GET    | `/api/v1/recommendations/{sessionId}`             | Personalized recommendations          |
| GET    | `/api/v1/recommendations/product/{productId}`     | Product-based recommendations         |

### Orders

| Method | Endpoint                  | Description                                    |
|--------|---------------------------|------------------------------------------------|
| POST   | `/api/v1/orders/create`   | Order webhook — links order to session, marks purchased, feeds training data |

### Dashboard

| Method | Endpoint                          | Description                       |
|--------|-----------------------------------|-----------------------------------|
| GET    | `/api/dashboard/stats`            | Overview statistics               |
| GET    | `/api/dashboard/sessions`         | Sessions list + auto-labeling     |
| POST   | `/api/dashboard/sessions/label`   | Manually label a session          |
| GET    | `/api/dashboard/analytics`        | Intent/device distribution        |
| GET    | `/api/dashboard/predictions`      | Saved AI predictions              |
| GET    | `/api/dashboard/api-keys`         | List / create API keys            |
| GET/POST | `/api/dashboard/store-config`   | Get / save external store config  |
| POST   | `/api/dashboard/store-config/sync`| Run manual store sync             |

### Auth

| Method | Endpoint                     | Description          |
|--------|------------------------------|----------------------|
| POST   | `/api/auth/register`         | Create an account    |
| POST   | `/api/auth/login`            | Log in (JWT cookie)  |
| POST   | `/api/auth/logout`           | Log out              |
| GET    | `/api/auth/session`          | Current session      |

---

## Database (Prisma)

Key models: `User`, `ApiKey`, `StoreConfig` (store connection + table mapping),
`Session`, `MouseEvent`, `Search`, `FeatureVector`, `Prediction`, `StoreProduct`,
`ProductSyncLog`, `ModelVersion`, `UsageLog`.

The store connection stores the external database credentials, column mapping
for products / customers / orders / searches, and sync settings.

---

## Security

- Password hashing with **bcrypt**
- **JWT** cookies for dashboard sessions
- **API key** validation for SDK endpoints
- **Rate limiting** on dashboard routes
- SDK payload **validation** in the collect route

---

## Development Notes

- The `engine/` folder is also used as a source of the deployed ML model; the
  gateway talks to it over HTTP (`AI_ENGINE_URL`).
- Next.js 16 App Router is used; route handlers read dynamic params via the
  Promise-based API.
- TypeScript strict mode is enabled in `gateway`, `connectors`, and the store
  demo.

## License

Proprietary — for internal use.
