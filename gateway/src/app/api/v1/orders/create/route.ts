import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

interface OrderItem {
    id: string;
    name: string;
    price: number;
    category: string;
    quantity: number;
}

interface OrderWebhookPayload {
    userId?: string;
    customerId?: string;
    sessionId?: string;
    visitorId?: string;
    orderId: string;
    total: number;
    items: OrderItem[];
    orderDate: string;
    storeId?: string;
}

// When a webhook does not name its store, pick stores that already have any of
// the ordered products — best-effort attribution for the Store dashboard.
async function _candidateStores(prisma: any, items: OrderItem[]): Promise<string[]> {
    const ids = items.map((i) => String(i.id));
    const matching = await prisma.storeProduct.findMany({
        where: { externalId: { in: ids } },
        select: { storeId: true },
    });
    const stores = [...new Set(matching.map((m: any) => m.storeId as string))];
    return stores.length ? (stores as string[]) : [];
}

// After a purchase, mark every EARLIER session of the same buyer as part of the
// funnel path that converted. These become positive ML examples:
//   converted = true, outcome = its own funnel stage, convertedAt = purchase time.
// Sessions are matched by visitorId (anonymous) OR customerId (logged-in) so we
// reconstruct the full journey visitor→cart→checkout→buy even before login.
async function markConvertedPathSessions(prisma: any, identities: (string | null | undefined)[], purchaseAt: Date, purchaseSessionId: string) {
    const packed: string[] = [];
    for (const id of identities) {
        const s = String(id || '').trim();
        if (s) packed.push(s);
    }
    if (!packed.length) return { marked: 0 };

    const marked = await prisma.session.updateMany({
        where: {
            id: { not: purchaseSessionId },
            OR: [
                { customerId: { in: packed } },
                { visitorId: { in: packed } },
            ],
            startTime: { lt: purchaseAt },
            orderId: null,
            converted: false,
        },
        data: { converted: true, convertedAt: purchaseAt },
    });
    if (marked.count > 0) {
        console.log(`🏷️ Marked ${marked.count} pre-purchase session(s) as converted → ${packed.join(', ')}`);
    }
    return { marked: marked.count };
}

export async function POST(request: Request) {
    try {
        const body: OrderWebhookPayload = await request.json();
        const { userId, customerId, sessionId, orderId, total, items, orderDate, storeId } = body;

        if (!orderId) {
            return NextResponse.json(
                { error: 'orderId is required' },
                { status: 400 }
            );
        }

        const orderTimestamp = orderDate ? new Date(orderDate) : new Date();
        const orderItemsJson = JSON.stringify(items || []);

        // The store customer id can be sent as userId (store Express legacy) or
        // customerId (newer payloads). Never write it into the FK userId column.
        const customer = String(customerId || userId || '') || null;

        let session: any = null;

        // Priority 0: session already linked to this order (webhook retries).
        session = await prisma.session.findFirst({
            where: { orderId },
            orderBy: { orderDate: 'desc' },
        });

        // Priority 1: exact sessionId (most reliable link).
        if (!session && sessionId) {
            session = await prisma.session.findUnique({ where: { id: sessionId } });
        }

        // Priority 2: a session of the same customer that started closest to the
        // order time (within a 48h window) — lets us catch delayed checkouts.
        if (!session && customer) {
            const windowStart = new Date(orderTimestamp.getTime() - 48 * 60 * 60 * 1000);
            session = await prisma.session.findFirst({
                where: {
                    customerId: customer,
                    startTime: { gte: windowStart, lte: orderTimestamp },
                    orderId: null,
                },
                orderBy: { startTime: 'desc' },
            });
        }

        // Priority 3: create a purchase session from the order alone.
        let sessionIdOut = session?.id || null;
        let linked = !!session;

        const data = {
            customerId: customer,
            visitorId: body.visitorId || undefined,
            purchased: true,
            purchaseAmount: total,
            orderId,
            orderItems: orderItemsJson,
            orderDate: orderTimestamp,
        };

        if (session) {
            await prisma.session.update({
                where: { id: session.id },
                data,
            });
            sessionIdOut = session.id;
            console.log('✅ Order linked to session:', session.id, '| customer:', customer || 'none');
        } else {
            const created = await prisma.session.create({
                data: {
                    id: `order_${orderId}_${Date.now()}`.slice(0, 60),
                    startTime: orderTimestamp,
                    endTime: orderTimestamp,
                    ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
                    userAgent: request.headers.get('user-agent') || 'unknown',
                    ...data,
                },
            });
            sessionIdOut = created.id;
            console.log('✅ Purchase session created:', created.id);
        }

        // 🎯 خودکار مارک تمام مسیر قبل از خرید: همه session های قبلی همین
        // خریدار (با visitorId یا customerId) جزو فانلِ منجر به تبدیل می‌شوند.
        await markConvertedPathSessions(
            prisma,
            [
                customer,
                body.visitorId,
                (session as any)?.visitorId || null,
            ],
            orderTimestamp,
            sessionIdOut
        );

        // Update per-product sold/revenue counters instantly so the Store
        // dashboard reflects a new order without waiting for a connector sync.
        if (Array.isArray(items) && items.length) {
            const targetStores = storeId
                ? [String(storeId)]
                : await _candidateStores(prisma, items);

            for (const sid of targetStores) {
                let orderEvent;
                try {
                    orderEvent = await prisma.orderEvent.findUnique({
                        where: {
                            storeId_externalOrderId: { storeId: sid, externalOrderId: String(orderId) },
                        },
                    });
                } catch (err: any) {
                    orderEvent = null;
                }

                if (!orderEvent) {
                    for (const item of items) {
                        const externalId = String(item.id);
                        if (!externalId) continue;
                        const price = Number(item.price) || 0;
                        const qty = Number(item.quantity) || 1;
                        const revenue = price * qty;

                        try {
                            const existing = await prisma.storeProduct.findUnique({
                                where: { storeId_externalId: { storeId: sid, externalId } },
                            });
                            if (existing) {
                                await prisma.storeProduct.update({
                                    where: { id: existing.id },
                                    data: {
                                        soldCount: existing.soldCount + qty,
                                        revenue: (existing.revenue || 0) + revenue,
                                    },
                                });
                            } else {
                                await prisma.storeProduct.create({
                                    data: {
                                        storeId: sid,
                                        externalId,
                                        name: item.name || `(product ${externalId})`,
                                        price: price || 0,
                                        category: item.category || '',
                                        soldCount: qty,
                                        revenue,
                                    },
                                });
                            }
                        } catch (err: any) {
                            console.error('❌ Store product counter update failed:', err.message);
                        }
                    }

                    await prisma.orderEvent.create({
                        data: {
                            storeId: sid,
                            externalOrderId: String(orderId),
                            customerId: customer || '',
                            amount: Number(total) || 0,
                            orderDate: orderTimestamp,
                        },
                    }).catch((err: any) => console.error('❌ orderEvent create failed:', err.message));
                }
            }
        }

        return NextResponse.json({
            success: true,
            sessionId: sessionIdOut,
            linked,
            message: linked
                ? 'Session updated with order data'
                : 'Purchase session created from order',
        });
    } catch (error: any) {
        console.error('❌ Order webhook error:', error.message);
        return NextResponse.json(
            { error: error.message },
            { status: 500 }
        );
    }
}