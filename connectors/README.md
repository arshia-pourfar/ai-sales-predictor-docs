# AI Sales Predictor — Connectors

Read + normalize data from external e-commerce stores. All connectors implement
a single `StoreConnector` contract, so the gateway does not care whether the
store is a PostgreSQL schema, MySQL database, Shopify, or WooCommerce shop.

> Connectors are **read-only**. Write to gateway caches is handled by the
> store-sync service.

## Quick start

```ts
import { createConnector } from './connectors';

const connector = createConnector('POSTGRES', {
  config: {
    host: 'db.example.com',
    database: 'shop',
    username: 'reader',
    password: 'secret',
    port: 5432,
  },
  map: {
    productsTable: 'products',
    productIdColumn: 'id',
    productNameColumn: 'title',
    productPriceColumn: 'price',
  },
});

await connector.connect();
const products = await connector.syncProducts();
const customers = await connector.syncCustomers();
const orders = await connector.syncOrders();
await connector.disconnect();
```

## Store types

| StoreType      | Implementation                                  |
|----------------|--------------------------------------------------|
| `POSTGRES`     | `PostgresConnector` (pg)                        |
| `MYSQL`        | `MySQLConnector` (mysql2)                       |
| `SHOPIFY`      | `ShopifyConnector` (REST stub)                  |
| `WOOCOMMERCE`  | `WooCommerceConnector` (REST stub)              |
| `CUSTOM`       | Requires an explicit implementation             |

## Contract

```ts
interface StoreConnector {
  connect(): Promise<void>;
  syncProducts(options?: SyncOptions): Promise<ExternalProduct[]>;
  syncCustomers(options?: SyncOptions): Promise<ExternalCustomer[]>;
  syncOrders(options?: SyncOptions): Promise<ExternalOrder[]>;
  syncAll(options?: SyncOptions): Promise<SyncResult>;
  disconnect(): Promise<void>;
}
```

## Development

```bash
npm install
npm run build     # tsc -> dist/
npm run typecheck
```