import { Pool } from 'pg';
import { BaseConnector } from './connector';
import type {
    ExternalCustomer,
    ExternalOrder,
    ExternalProduct,
    StoreConnectionConfig,
    SyncOptions,
} from './types';

export interface PostgresTableMap {
    productsTable?: string;
    productIdColumn?: string;
    productNameColumn?: string;
    productPriceColumn?: string;
    productCategoryColumn?: string;
    productDescriptionColumn?: string;
    productImageColumn?: string;

    customersTable?: string;
    customerIdColumn?: string;
    customerEmailColumn?: string;
    customerNameColumn?: string;

    ordersTable?: string;
    orderIdColumn?: string;
    orderCustomerColumn?: string;
    orderTotalColumn?: string;
    orderDateColumn?: string;
}

/**
 * Connector for external PostgreSQL-backed stores. Reads and normalizes
 * product / customer / order tables into the shared domain types. Column
 * names are configurable through the table map so arbitrary store schemas can
 * be connected without code changes.
 */
export class PostgresConnector extends BaseConnector {
    private pool: Pool | null = null;
    private map: Required<PostgresTableMap>;

    constructor(config: StoreConnectionConfig, map: PostgresTableMap = {}) {
        super(config);
        this.map = {
            productsTable: 'products',
            productIdColumn: 'id',
            productNameColumn: 'name',
            productPriceColumn: 'price',
            productCategoryColumn: 'category',
            productDescriptionColumn: 'description',
            productImageColumn: 'image_url',

            customersTable: 'customers',
            customerIdColumn: 'id',
            customerEmailColumn: 'email',
            customerNameColumn: 'name',

            ordersTable: 'orders',
            orderIdColumn: 'id',
            orderCustomerColumn: 'customer_id',
            orderTotalColumn: 'total',
            orderDateColumn: 'created_at',
            ...map,
        };
    }

    private getPool(): Pool {
        if (!this.pool) {
            this.pool = new Pool({
                host: this.config.host,
                port: this.config.port ?? 5432,
                database: this.config.database,
                user: this.config.username,
                password: this.config.password,
                connectionTimeoutMillis: 8000,
            });
        }
        return this.pool;
    }

    async connect(): Promise<void> {
        // Lazily initialized pool; verify with a trivial query.
        await this.getPool().query('SELECT 1');
    }

    private ident(name: string): string {
        return `"${name.replace(/"/g, '""')}"`;
    }

    async syncProducts(options?: SyncOptions): Promise<ExternalProduct[]> {
        const limit = options?.limit ?? 1000;
        const q = `SELECT ${this.map.productIdColumn} AS id, ${this.map.productNameColumn} AS name, ${this.map.productPriceColumn} AS price, ${this.map.productCategoryColumn} AS category, ${this.map.productDescriptionColumn} AS description, ${this.map.productImageColumn} AS image FROM ${this.ident(this.map.productsTable)} LIMIT $1`;
        const { rows } = await this.getPool().query(q, [limit]);
        return rows.map((r: any) => ({
            externalId: String(r.id),
            name: String(r.name ?? 'Unknown'),
            price: Number(r.price) || 0,
            category: r.category ? String(r.category) : undefined,
            description: r.description ? String(r.description) : undefined,
            imageUrl: r.image ? String(r.image) : undefined,
        }));
    }

    async syncCustomers(options?: SyncOptions): Promise<ExternalCustomer[]> {
        const limit = options?.limit ?? 1000;
        const q = `SELECT ${this.map.customerIdColumn} AS id, ${this.map.customerEmailColumn} AS email, ${this.map.customerNameColumn} AS name FROM ${this.ident(this.map.customersTable)} LIMIT $1`;
        const { rows } = await this.getPool().query(q, [limit]);
        return rows.map((r: any) => ({
            externalCustomerId: String(r.id),
            email: r.email ? String(r.email) : undefined,
            name: r.name ? String(r.name) : undefined,
        }));
    }

    async syncOrders(options?: SyncOptions): Promise<ExternalOrder[]> {
        const limit = options?.limit ?? 500;
        const params: unknown[] = [limit];
        let filter = '';
        if (options?.since) {
            params.push(options.since);
            filter = ` WHERE ${this.map.orderDateColumn} >= $2`;
        }
        const q = `SELECT ${this.map.orderIdColumn} AS id, ${this.map.orderCustomerColumn} AS customer_id, ${this.map.orderTotalColumn} AS total, ${this.map.orderDateColumn} AS date FROM ${this.ident(this.map.ordersTable)}${filter} ORDER BY ${this.map.orderDateColumn} DESC LIMIT $1`;
        const { rows } = await this.getPool().query(q, params);
        return rows.map((r: any) => ({
            externalOrderId: String(r.id),
            customerId: r.customer_id ? String(r.customer_id) : undefined,
            amount: Number(r.total) || 0,
            createdAt: r.date ? new Date(r.date).toISOString() : new Date().toISOString(),
            products: [],
        }));
    }

    async disconnect(): Promise<void> {
        if (this.pool) {
            await this.pool.end();
            this.pool = null;
        }
    }
}