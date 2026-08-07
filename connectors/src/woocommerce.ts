import { BaseConnector } from './connector';
import type {
    ExternalCustomer,
    ExternalOrder,
    ExternalProduct,
    StoreConnectionConfig,
    SyncOptions,
} from './types';

/**
 * WooCommerce REST connector.
 *
 * Future-ready stub using the WooCommerce REST API (WooCommerce auth via
 * consumer key/secret passed as `username`/`password`).
 */
export class WooCommerceConnector extends BaseConnector {
    private get endpoint(): string {
        return `${this.config.host}`.replace(/\/$/, '');
    }

    private get consumerKey(): string {
        return String(this.config.username || '');
    }

    private get consumerSecret(): string {
        return String(this.config.password || '');
    }

    private async request(path: string): Promise<any> {
        const auth = Buffer.from(`${this.consumerKey}:${this.consumerSecret}`).toString('base64');
        const res = await fetch(`${this.endpoint}${path}`, {
            headers: { Authorization: `Basic ${auth}` },
            signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Error(`WooCommerce API ${res.status}: ${res.statusText}`);
        return res.json();
    }

    async syncProducts(options?: SyncOptions): Promise<ExternalProduct[]> {
        const per = options?.limit ?? 100;
        const data = await this.request(`/wp-json/wc/v3/products?per_page=${per}`);
        return (data || []).map((p: any) => ({
            externalId: String(p.id),
            name: p.name ?? 'Unknown',
            description: p.short_description ?? undefined,
            price: Number(p.price) || 0,
            category: p.categories?.[0]?.name ?? undefined,
            imageUrl: p.images?.[0]?.src ?? undefined,
        }));
    }

    async syncCustomers(options?: SyncOptions): Promise<ExternalCustomer[]> {
        const per = options?.limit ?? 100;
        const data = await this.request(`/wp-json/wc/v3/customers?per_page=${per}`);
        return (data || []).map((c: any) => ({
            externalCustomerId: String(c.id),
            email: c.email ?? undefined,
            name: c.first_name ? `${c.first_name} ${c.last_name || ''}`.trim() : undefined,
        }));
    }

    async syncOrders(options?: SyncOptions): Promise<ExternalOrder[]> {
        const per = options?.limit ?? 100;
        const data = await this.request(`/wp-json/wc/v3/orders?per_page=${per}`);
        return (data || []).map((o: any) => ({
            externalOrderId: String(o.id),
            customerId: o.customer_id ? String(o.customer_id) : undefined,
            amount: Number(o.total) || 0,
            createdAt: o.date_created ? new Date(o.date_created).toISOString() : new Date().toISOString(),
            products: (o.line_items || []).map((li: any) => ({
                productId: String(li.product_id),
                quantity: li.quantity || 0,
                price: Number(li.total) / (li.quantity || 1) || 0,
            })),
        }));
    }
}