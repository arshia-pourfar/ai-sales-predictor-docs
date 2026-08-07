import { prisma } from './prisma';
import { Pool } from 'pg';

interface SyncResult {
    products: number;
    orders: number;
    errors: string[];
}

function storeIdFor(userId: string) {
    return `${userId}_store`;
}

// Read the store's real catalog from the configured store DB and upsert into
// the gateway StoreProduct table (scoped by storeId).
export async function syncStoreProducts(userId: string): Promise<SyncResult> {
    const config = await prisma.storeConfig.findUnique({ where: { userId } });
    if (!config) throw new Error('No store config found. Save a config first.');

    const errors: string[] = [];
    const pool = new Pool({
        host: config.databaseHost,
        port: config.databasePort,
        database: config.databaseName,
        user: config.databaseUser,
        password: config.databasePassword,
        connectionTimeoutMillis: 5000,
    });

    let productCount = 0;
    try {
        const { rows } = await pool.query(
            `SELECT ${config.productIdColumn} AS id, ${config.productNameColumn} AS name, ${config.productPriceColumn} AS price, ${config.productCategoryColumn} AS category FROM ${config.productsTable} LIMIT 1000`
        );

        const storeId = storeIdFor(userId);
        for (const p of rows) {
            const externalId = String(p.id);
            try {
                await prisma.storeProduct.upsert({
                    where: { storeId_externalId: { storeId, externalId } },
                    update: {
                        name: String(p.name || 'Unknown'),
                        price: Number(p.price) || 0,
                        category: String(p.category || 'uncategorized'),
                    },
                    create: {
                        storeId,
                        externalId,
                        name: String(p.name || 'Unknown'),
                        price: Number(p.price) || 0,
                        category: String(p.category || 'uncategorized'),
                    },
                });
                productCount++;
            } catch (e: any) {
                errors.push(`Product ${externalId}: ${e.message}`);
            }
        }

        await prisma.storeConfig.update({
            where: { userId },
            data: { lastSyncAt: new Date(), lastSyncStatus: 'success' },
        });
    } catch (e: any) {
        errors.push(e.message);
        await prisma.storeConfig.update({
            where: { userId },
            data: { lastSyncStatus: 'failed' },
        });
    } finally {
        await pool.end();
    }

    return { products: productCount, orders: 0, errors };
}

// Read orders from the store DB and auto-label matching sessions (by customerId
// within a 48h window) as purchases from the order data.
export async function syncStoreOrders(userId: string): Promise<SyncResult> {
    const config = await prisma.storeConfig.findUnique({ where: { userId } });
    if (!config) throw new Error('No store config found. Save a config first.');

    const errors: string[] = [];
    const pool = new Pool({
        host: config.databaseHost,
        port: config.databasePort,
        database: config.databaseName,
        user: config.databaseUser,
        password: config.databasePassword,
        connectionTimeoutMillis: 5000,
    });

    let orderCount = 0;
    try {
        const since = new Date(Date.now() - 48 * 60 * 60 * 1000);
        const { rows } = await pool.query(
            `SELECT ${config.orderIdColumn} AS id, ${config.orderCustomerColumn} AS customer_id, ${config.orderTotalColumn} AS total, ${config.orderDateColumn} AS date FROM ${config.ordersTable} WHERE ${config.orderDateColumn} >= $1 LIMIT 500`,
            [since]
        );

        for (const o of rows) {
            const customer = String(o.customer_id);
            if (!customer) continue;
            const orderTimestamp = o.date ? new Date(o.date) : new Date();
            const windowStart = new Date(orderTimestamp.getTime() - 48 * 60 * 60 * 1000);

            const session = await prisma.session.findFirst({
                where: {
                    customerId: customer,
                    startTime: { gte: windowStart, lte: orderTimestamp },
                    orderId: null,
                },
                orderBy: { startTime: 'desc' },
            });

            if (session) {
                await prisma.session.update({
                    where: { id: session.id },
                    data: {
                        purchased: true,
                        purchaseAmount: Number(o.total) || 0,
                        orderId: String(o.id),
                        orderDate: orderTimestamp,
                    },
                });
                orderCount++;
            }
        }
    } catch (e: any) {
        errors.push(e.message);
    } finally {
        await pool.end();
    }

    return { products: 0, orders: orderCount, errors };
}

export async function syncStoreCustomers(userId: string): Promise<SyncResult> {
    // Customer records are not stored in the gateway yet; this is reserved for
    // per-customer personalization. Return empty result for now.
    return { products: 0, orders: 0, errors: [] };
}