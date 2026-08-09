import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireConnectorKey } from '@/lib/connector-auth';

interface SyncOrder {
    external_order_id: string;
    customer_id?: string | null;
    products?: any[];
    total_amount: number;
    status?: string | null;
    created_at?: string;
}

export async function POST(request: Request) {
    const unauthorized = requireConnectorKey(request);
    if (unauthorized) return unauthorized;

    try {
        const body = await request.json();
        const { store_id, orders }: { store_id?: string; orders?: SyncOrder[] } = body;

        if (!store_id || !Array.isArray(orders)) {
            return NextResponse.json(
                { error: 'store_id and orders[] are required' },
                { status: 400 }
            );
        }

        let created = 0;
        let updated = 0;
        const errors: string[] = [];

        for (const o of orders) {
            if (!o.external_order_id) {
                errors.push('order missing external_order_id');
                continue;
            }
            const storeId = String(store_id);
            const amount = Number(o.total_amount ?? 0);
            const orderDate = o.created_at ? new Date(o.created_at) : new Date();
            const customer = String(o.customer_id || '');
            const status = o.status ? String(o.status) : undefined;

            try {
                // Persist the order event for ML / analytics.
                const existing = await prisma.orderEvent.findFirst({
                    where: { storeId, externalOrderId: String(o.external_order_id) },
                });
                if (existing) {
                    await prisma.orderEvent.update({
                        where: { id: existing.id },
                        data: {
                            amount,
                            orderDate,
                            customerId: customer || existing.customerId,
                            status: status ?? existing.status,
                        },
                    });
                    updated += 1;
                } else {
                    await prisma.orderEvent.create({
                        data: {
                            storeId,
                            externalOrderId: String(o.external_order_id),
                            customerId: customer || null,
                            amount,
                            status: status || null,
                            orderDate,
                        },
                    });
                    created += 1;
                }

                // Link order to a purchase session so the ML labels it as bought.
                let session: any = await prisma.session.findFirst({
                    where: { orderId: String(o.external_order_id) },
                    orderBy: { orderDate: 'desc' },
                });
                if (!session && customer) {
                    const windowStart = new Date(orderDate.getTime() - 48 * 60 * 60 * 1000);
                    session = await prisma.session.findFirst({
                        where: {
                            customerId: customer,
                            startTime: { gte: windowStart, lte: orderDate },
                            orderId: null,
                        },
                        orderBy: { startTime: 'desc' },
                    });
                }
                if (session) {
                    await prisma.session.update({
                        where: { id: session.id },
                        data: {
                            purchased: true,
                            purchaseAmount: amount,
                            orderId: String(o.external_order_id),
                            orderDate,
                        },
                    });
                }
            } catch (e: any) {
                errors.push(`order ${o.external_order_id}: ${e.message}`);
            }
        }

        return NextResponse.json({
            success: errors.length === 0,
            created,
            updated,
            total: created + updated,
            errors,
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}