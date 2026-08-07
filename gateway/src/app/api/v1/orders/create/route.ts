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
    orderId: string;
    total: number;
    items: OrderItem[];
    orderDate: string;
}

export async function POST(request: Request) {
    try {
        const body: OrderWebhookPayload = await request.json();
        const { userId, customerId, sessionId, orderId, total, items, orderDate } = body;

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