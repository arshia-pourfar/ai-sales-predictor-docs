/**
 * Next.js instrumentation hook. Runs once when the server boots.
 * Starts the 15-minute background store sync loop for all active stores.
 */
export async function register() {
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        const { startBackgroundSync } = await import('./lib/store-sync-scheduler');
        startBackgroundSync();
    }
}