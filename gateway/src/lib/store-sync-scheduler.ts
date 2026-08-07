import { prisma } from './prisma';
import { syncStoreProducts, syncStoreOrders } from './store-sync';

export const SYNC_INTERVAL_MS = 15 * 60 * 1000; // every 15 minutes

// Guards against the Next.js dev server registering multiple timers. Module
// state persists across hot reloads within the same dev worker, so a module
// scope variable is enough to prevent duplicate loops.
let syncTimer: ReturnType<typeof setInterval> | null = null;

/**
 * Runs a background sync for every store config that has autoSync enabled.
 * Started via the instrumentation hook (see gateway/src/instrumentation.ts).
 */
export function startBackgroundSync(): void {
    if (syncTimer) return;
    syncTimer = setInterval(runSyncForAllStores, SYNC_INTERVAL_MS);
    console.log('🤖 Background store sync scheduled (every 15 min)');
    // fire once shortly after boot
    setTimeout(runSyncForAllStores, 8000);
}

export async function runSyncForAllStores(): Promise<void> {
    const overview = { products: 0, orders: 0, errors: 0, stores: 0 };
    try {
        const storeConfigs = await prisma.storeConfig.findMany({
            where: { isActive: true },
        });

        for (const config of storeConfigs) {
            try {
                if (config.autoSync) {
                    const p = await syncStoreProducts(config.userId);
                    const o = await syncStoreOrders(config.userId);
                    overview.products += p.products + o.orders;
                    overview.orders += o.orders;
                    await runSyncStatus(config.userId, p.errors.concat(o.errors));
                }
                overview.stores += 1;
            } catch (e: any) {
                overview.errors += 1;
                console.error(`⚠️ Sync failed for store ${config.userId}:`, e.message);
            }
        }

        console.log('📥 Background sync complete', JSON.stringify(overview));
    } catch (e: any) {
        console.error('⚠️ Background sync error:', e.message);
    }
}

async function runSyncStatus(userId: string, errors: string[]): Promise<void> {
    await prisma.storeConfig.update({
        where: { userId },
        data: {
            lastSyncAt: new Date(),
            lastSyncStatus: errors.length ? 'failed' : 'success',
        },
    });
}