import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireConnectorKey } from '@/lib/connector-auth';

interface SyncCustomer {
    external_customer_id: string;
    email?: string | null;
    name?: string | null;
    region?: string | null;
    purchase_count?: number;
    created_at?: string;
}

export async function POST(request: Request) {
    const unauthorized = requireConnectorKey(request);
    if (unauthorized) return unauthorized;

    try {
        const body = await request.json();
        const { store_id, customers }: { store_id?: string; customers?: SyncCustomer[] } = body;

        if (!store_id || !Array.isArray(customers)) {
            return NextResponse.json(
                { error: 'store_id and customers[] are required' },
                { status: 400 }
            );
        }

        let created = 0;
        let updated = 0;
        const errors: string[] = [];
        const storeId = String(store_id);

        for (const c of customers) {
            if (!c.external_customer_id) {
                errors.push('customer missing external_customer_id');
                continue;
            }
            try {
                const existing = await prisma.customerProfile.findUnique({
                    where: {
                        storeId_externalCustomerId: {
                            storeId,
                            externalCustomerId: String(c.external_customer_id),
                        },
                    },
                });
                if (existing) {
                    await prisma.customerProfile.update({
                        where: { id: existing.id },
                        data: {
                            email: c.email ?? existing.email,
                            name: c.name ?? existing.name,
                            city: c.region ?? existing.city,
                            purchaseCount:
                                c.purchase_count != null ? existing.purchaseCount + c.purchase_count : existing.purchaseCount,
                        },
                    });
                    updated += 1;
                } else {
                    await prisma.customerProfile.create({
                        data: {
                            storeId,
                            externalCustomerId: String(c.external_customer_id),
                            email: c.email ?? null,
                            name: c.name ?? null,
                            city: c.region ?? null,
                            purchaseCount: c.purchase_count ?? 1,
                        },
                    });
                    created += 1;
                }
            } catch (e: any) {
                errors.push(`customer ${c.external_customer_id}: ${e.message}`);
            }
        }

        // Recompute purchaseCount / totalSpent / lastPurchaseAt from raw order
        // events + line items so the numbers stay consistent.
        try {
            await _recomputeCustomerStats(storeId);
        } catch (e: any) {
            errors.push(`stats recompute: ${e.message}`);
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

async function _recomputeCustomerStats(storeId: string) {
    const events = await prisma.orderEvent.findMany({
        where: { storeId, customerId: { not: '' } },
        select: { customerId: true, amount: true, orderDate: true },
    });
    const aggregate = new Map<
        string,
        { orders: number; spent: number; last: Date | null }
    >();
    for (const ev of events) {
        const id = String(ev.customerId || '');
        if (!id) continue;
        const cur = aggregate.get(id) || { orders: 0, spent: 0, last: null };
        cur.orders += 1;
        cur.spent += ev.amount || 0;
        if (ev.orderDate && (!cur.last || ev.orderDate > cur.last)) cur.last = ev.orderDate;
        aggregate.set(id, cur);
    }

    for (const [customerId, stats] of aggregate) {
        const profile = await prisma.customerProfile.findUnique({
            where: { storeId_externalCustomerId: { storeId, externalCustomerId: customerId } },
        });
        if (!profile) continue;
        await prisma.customerProfile.update({
            where: { id: profile.id },
            data: {
                purchaseCount: stats.orders,
                totalSpent: Math.round(stats.spent * 100) / 100,
                lastPurchaseAt: stats.last,
            },
        });
    }
}