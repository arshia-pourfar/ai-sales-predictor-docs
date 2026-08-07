import type {
    ExternalCustomer,
    ExternalOrder,
    ExternalProduct,
    StoreConnectionConfig,
    SyncOptions,
    SyncResult,
} from './types';

/**
 * Common contract implemented by every store connector.
 *
 * Connectors only READ and NORMALIZE data from external stores. Writes to the
 * gateway cache are handled by the store-sync service, so these methods are
 * intentionally pure reads. `connect()` validates credentials lazily when the
 * first sync method is called.
 */
export interface StoreConnector {
    connect(): Promise<void>;
    syncProducts(options?: SyncOptions): Promise<ExternalProduct[]>;
    syncCustomers(options?: SyncOptions): Promise<ExternalCustomer[]>;
    syncOrders(options?: SyncOptions): Promise<ExternalOrder[]>;
    syncAll(options?: SyncOptions): Promise<SyncResult>;
    disconnect(): Promise<void>;
}

/**
 * Convenience base class that already satisfies the StoreConnector contract.
 * SQL connectors subclass it and implement the concrete sync methods.
 */
export abstract class BaseConnector implements StoreConnector {
    protected config: StoreConnectionConfig;

    constructor(config: StoreConnectionConfig = {}) {
        this.config = config;
    }

    async connect(): Promise<void> {
        // Overridden by connectors that need an open pool/connection.
        return;
    }

    abstract syncProducts(options?: SyncOptions): Promise<ExternalProduct[]>;
    abstract syncCustomers(options?: SyncOptions): Promise<ExternalCustomer[]>;
    abstract syncOrders(options?: SyncOptions): Promise<ExternalOrder[]>;

    async syncAll(options?: SyncOptions): Promise<SyncResult> {
        const [products, customers, orders] = await Promise.all([
            this.syncProducts(options),
            this.syncCustomers(options),
            this.syncOrders(options),
        ]);
        return { products, customers, orders };
    }

    async disconnect(): Promise<void> {
        // Overridden by subclasses that own a pool/connection.
        return undefined;
    }
}