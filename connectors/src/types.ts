/**
 * Core domain types shared across all connectors and used to normalize
 * data coming from external e-commerce systems into the gateway cache
 * (StoreProduct / Customer / Order).
 */

export type StoreType =
    | 'POSTGRES'
    | 'MYSQL'
    | 'SHOPIFY'
    | 'WOOCOMMERCE'
    | 'CUSTOM';

export interface StoreConnectionConfig {
    host?: string;
    database?: string;
    username?: string;
    password?: string;
    port?: number;
    [key: string]: unknown;
}

/** Normalized product as returned by any connector. */
export interface ExternalProduct {
    externalId: string;
    name: string;
    description?: string;
    price: number;
    category?: string;
    imageUrl?: string;
    metadata?: Record<string, unknown>;
}

/** Normalized customer as returned by any connector. */
export interface ExternalCustomer {
    externalCustomerId: string;
    email?: string;
    name?: string;
    metadata?: Record<string, unknown>;
}

/** Normalized order as returned by any connector. */
export interface ExternalOrder {
    externalOrderId: string;
    customerId?: string;
    products: { productId: string; quantity: number; price?: number }[];
    amount: number;
    createdAt: string;
}

export interface SyncOptions {
    since?: Date;
    limit?: number;
}

export interface SyncResult {
    products: ExternalProduct[];
    customers: ExternalCustomer[];
    orders: ExternalOrder[];
}