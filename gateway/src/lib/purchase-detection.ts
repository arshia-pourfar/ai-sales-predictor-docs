import { prisma } from '@/lib/prisma';

// The order webhook is created when an order is placed. Instead of relying on a
// manual label, we infer purchase vs browsing:
//   - A session carrying an orderId (set by the order webhook) is a PURCHASE.
//   - Sessions of the same customerId that ended BEFORE that purchase and that
//     the webhook could not link are marked as BROWSING (no purchase).
//
// Called on dashboard GET so labels are persisted and filters stay accurate.

export async function autoDetectPurchases() {
    try {
        const purchases = await prisma.session.findMany({
            where: { orderId: { not: null } },
            select: {
                id: true,
                customerId: true,
                startTime: true,
                orderDate: true,
                orderId: true,
            },
            orderBy: { startTime: 'asc' },
        });

        let linked = 0;
        let browsing = 0;

        for (const purchase of purchases) {
            if (!purchase.customerId) continue;

            // Sessions from the same customer that ended before the purchase
            // session started are browsing sessions (they did not convert).
            const siblings = await prisma.session.findMany({
                where: {
                    id: { not: purchase.id },
                    customerId: purchase.customerId,
                    orderId: null,
                    endTime: { not: null, lte: purchase.startTime },
                },
                select: { id: true },
            });

            for (const sibling of siblings) {
                const updated = await prisma.session.updateMany({
                    where: { id: sibling.id },
                    data: { purchased: false },
                });
                browsing += updated.count;
            }
        }

        // Idempotency guard: never downgrade a purchase session.
        await prisma.session.updateMany({
            where: { orderId: { not: null }, purchased: false },
            data: { purchased: true },
        });
        const nowPurchased = await prisma.session.count({ where: { purchased: true } });

        return { linked, browsing, nowPurchased };
    } catch (error: any) {
        console.error('⚠️ autoDetectPurchases failed:', error.message);
        return { linked: 0, browsing: 0, nowPurchased: 0, error: error.message };
    }
}