import { BaseConnector } from './connector';
import type {
    ExternalCustomer,
    ExternalOrder,
    ExternalProduct,
    StoreConnectionConfig,
    SyncOptions,
} from './types';

/**
 * Shopify Admin REST/GraphQL connector.
 *
 * Future-ready stub: structure and payload shape are defined so the real
 * implementation only needs a storefront/admin HTTP client. Reads the store
 * catalog/customers/orders through Shopify's REST API.
 */
export class ShopifyConnector extends BaseConnector {
    private get endpoint(): string {
        return `${this.config.host}`.replace(/\/$/, '');
    }

    private get accessToken(): string {
        return String(this.config.password || this.config.accessToken || '');
    }

    private async request(path: string): Promise<any> {
        const res = await fetch(`${this.endpoint}${path}`, {
            headers: {
                'X-Shopify-Access-Token': this.accessToken,
                'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) throw new Error(`Shopify API ${res.status}: ${res.statusText}`);
        return res.json();
    }

    async syncProducts(options?: SyncOptions): Promise<ExternalProduct[]> {
        const limit = options?.limit ?? 250;
        const data = await this.request(`/admin/api/2024-01/products.json?limit=${limit}`);
        return (data.products || []).map((p: any) => ({
            externalId: String(p.id),
            name: p.title ?? 'Unknown',
            description: p.body_html ?? undefined,
            price: Number(p.variants?.[0]?.price) || 0,
            category: p.product_type ?? undefined,
            imageUrl: p.image?.src ?? undefined,
        }));
    }

    async syncCustomers(options?: SyncOptions): Promise<ExternalCustomer[]> {
        const limit = options?.limit ?? 250;
        const data = await this.request(`/admin/api/2024-01/customers.json?limit=${limit}`);
        return (data.customers || []).map((c: any) => ({
            externalCustomerId: String(c.id),
            email: c.email ?? undefined,
            name: c.first_name ? `${c.first_name} ${c.last_name || ''}`.trim() : undefined,
        }));
    }

    async syncOrders(options?: SyncOptions): Promise<ExternalOrder[]> {
        const limit = options?.limit ?? 250;
        const data = await this.request(`/admin/api/2024-01/orders.json?limit=${limit}`);
        return (data.orders || []).map((o: any) => ({
            externalOrderId: String(o.id),
            customerId: o.customer?.id ? String(o.customer.id) : undefined,
            amount: Number(o.total_price) || 0,
            createdAt: o.created_at ? new Date(o.created_at).toISOString() : new Date().toISOString(),
            products: (o.line_items || []).map((li: any) => ({
                productId: String(li.product_id ?? li.variant_id ?? ''),
                quantity: li.quantity || 0,
                price: Number(li.price) || 0,
            })),
        }));
    }
}