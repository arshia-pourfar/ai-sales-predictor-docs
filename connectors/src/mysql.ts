import mysql from 'mysql2/promise';
import { BaseConnector } from './connector';
import type {
    ExternalCustomer,
    ExternalOrder,
    ExternalProduct,
    StoreConnectionConfig,
    SyncOptions,
} from './types';

export interface MySQLTableMap {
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
 * Connector for external MySQL-backed stores. Read-only; column names are
 * configurable through the table map.
 */
export class MySQLConnector extends BaseConnector {
    private connection: mysql.Connection | null = null;
    private map: Required<MySQLTableMap>;

    constructor(config: StoreConnectionConfig, map: MySQLTableMap = {}) {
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

    private async getConnection(): Promise<mysql.Connection> {
        if (!this.connection) {
            this.connection = await mysql.createConnection({
                host: this.config.host,
                port: this.config.port ?? 3306,
                database: this.config.database,
                user: this.config.username,
                password: this.config.password,
                connectTimeout: 8000,
            });
        }
        return this.connection;
    }

    private ident(name: string): string {
        return `\`${name.replace(/`/g, '``')}\``;
    }

    async connect(): Promise<void> {
        const conn = await this.getConnection();
        await conn.query('SELECT 1');
    }

    async syncProducts(options?: SyncOptions): Promise<ExternalProduct[]> {
        const limit = options?.limit ?? 1000;
        const conn = await this.getConnection();
        const [rows] = await conn.query(
            `SELECT ${this.map.productIdColumn} AS id, ${this.map.productNameColumn} AS name, ${this.map.productPriceColumn} AS price, ${this.map.productCategoryColumn} AS category, ${this.map.productDescriptionColumn} AS description, ${this.map.productImageColumn} AS image FROM ${this.ident(this.map.productsTable)} LIMIT ?`,
            [limit]
        );
        return (rows as any[]).map((r) => ({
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
        const conn = await this.getConnection();
        const [rows] = await conn.query(
            `SELECT ${this.map.customerIdColumn} AS id, ${this.map.customerEmailColumn} AS email, ${this.map.customerNameColumn} AS name FROM ${this.ident(this.map.customersTable)} LIMIT ?`,
            [limit]
        );
        return (rows as any[]).map((r) => ({
            externalCustomerId: String(r.id),
            email: r.email ? String(r.email) : undefined,
            name: r.name ? String(r.name) : undefined,
        }));
    }

    async syncOrders(options?: SyncOptions): Promise<ExternalOrder[]> {
        const limit = options?.limit ?? 500;
        const conn = await this.getConnection();
        let q = `SELECT ${this.map.orderIdColumn} AS id, ${this.map.orderCustomerColumn} AS customer_id, ${this.map.orderTotalColumn} AS total, ${this.map.orderDateColumn} AS date FROM ${this.ident(this.map.ordersTable)} ORDER BY ${this.map.orderDateColumn} DESC LIMIT ?`;
        const params: unknown[] = [limit];
        if (options?.since) {
            q = `SELECT ${this.map.orderIdColumn} AS id, ${this.map.orderCustomerColumn} AS customer_id, ${this.map.orderTotalColumn} AS total, ${this.map.orderDateColumn} AS date FROM ${this.ident(this.map.ordersTable)} WHERE ${this.map.orderDateColumn} >= ? ORDER BY ${this.map.orderDateColumn} DESC LIMIT ?`;
            params.unshift(options.since);
        }
        const [rows] = await conn.query(q, params);
        return (rows as any[]).map((r) => ({
            externalOrderId: String(r.id),
            customerId: r.customer_id ? String(r.customer_id) : undefined,
            amount: Number(r.total) || 0,
            createdAt: r.date ? new Date(r.date).toISOString() : new Date().toISOString(),
            products: [],
        }));
    }

    async disconnect(): Promise<void> {
        if (this.connection) {
            await this.connection.end();
            this.connection = null;
        }
    }
}