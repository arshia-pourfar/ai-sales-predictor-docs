import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireConnectorKey } from '@/lib/connector-auth';

interface OrderItem {
    external_order_id?: string;
    customer_id?: string | null;
    external_product_id?: string;
    product_name?: string;
    quantity?: number;
    unit_price?: number;
    order_date?: string;
}

export async function POST(request: Request) {
    const unauthorized = requireConnectorKey(request);
    if (unauthorized) return unauthorized;

    try {
        const body = await request.json();
        const { store_id, items }: { store_id?: string; items?: OrderItem[] } = body;

        if (!store_id || !Array.isArray(items)) {
            return NextResponse.json(
                { error: 'store_id and items[] are required' },
                { status: 400 }
            );
        }

        let created = 0;
        let updated = 0;
        const errors: string[] = [];
        const storeId = String(store_id);

        for (const item of items) {
            const orderId = String(item.external_order_id || '');
            const productId = String(item.external_product_id || '');
            const customerId = String(item.customer_id || '');
            if (!orderId || !productId) {
                errors.push('order item missing external_order_id or external_product_id');
                continue;
            }
            try {
                const orderDate = item.order_date ? new Date(item.order_date) : null;
                const quantity = Number(item.quantity) || 0;
                const unitPrice = Number(item.unit_price) || 0;

                const existing = await prisma.storeOrderItem.findFirst({
                    where: { storeId, externalOrderId: orderId, productId },
                });
                if (existing) {
                    await prisma.storeOrderItem.update({
                        where: { id: existing.id },
                        data: {
                            customerId,
                            productName: item.product_name || existing.productName,
                            quantity,
                            unitPrice: unitPrice || existing.unitPrice,
                            orderDate,
                        },
                    });
                    updated += 1;
                } else {
                    await prisma.storeOrderItem.create({
                        data: {
                            storeId,
                            externalOrderId: orderId,
                            customerId,
                            productId,
                            productName: item.product_name || '',
                            quantity,
                            unitPrice,
                            orderDate,
                        },
                    });
                    created += 1;
                }
            } catch (e: any) {
                errors.push(`item ${orderId}/${productId}: ${e.message}`);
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