import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const storeId = url.searchParams.get('storeId');

        const where = storeId ? { storeId } : {};

        const customers = await prisma.customerProfile.findMany({
            where,
            orderBy: [{ totalSpent: 'desc' }, { purchaseCount: 'desc' }],
            select: {
                storeId: true,
                externalCustomerId: true,
                email: true,
                name: true,
                city: true,
                purchaseCount: true,
                totalSpent: true,
                lastPurchaseAt: true,
            },
        });

        // Per-customer purchase details from raw order lines.
        const items = storeId
            ? await prisma.storeOrderItem.findMany({
                  where: { storeId },
                  select: {
                      customerId: true,
                      productId: true,
                      productName: true,
                      quantity: true,
                      unitPrice: true,
                      orderDate: true,
                  },
              })
            : [];

        const byCustomer = new Map<string, { quantity: number; revenue: number; products: Map<string, number> }>();
        for (const it of items) {
            const id = it.customerId || '';
            const cur = byCustomer.get(id) || { quantity: 0, revenue: 0, products: new Map<string, number>() };
            cur.quantity += it.quantity;
            cur.revenue += (it.unitPrice || 0) * it.quantity;
            cur.products.set(it.productName || it.productId, (cur.products.get(it.productName || it.productId) || 0) + it.quantity);
            byCustomer.set(id, cur);
        }

        const rows = customers.map((c) => {
            const s = byCustomer.get(c.externalCustomerId);
            const topProducts = s
                ? [...s.products.entries()]
                      .sort((a, b) => b[1] - a[1])
                      .slice(0, 3)
                      .map(([name, qty]) => ({ name, quantity: qty }))
                : [];
            return {
                storeId: c.storeId,
                externalCustomerId: c.externalCustomerId,
                email: c.email,
                name: c.name || c.email || c.externalCustomerId,
                city: c.city || null,
                purchaseCount: c.purchaseCount,
                totalSpent: Math.round(c.totalSpent * 100) / 100,
                lastPurchaseAt: c.lastPurchaseAt,
                unitsPurchased: s?.quantity || 0,
                topProducts,
            };
        });

        // Best customers = highest spenders.
        const bestCustomers = rows.slice(0, 5);

        // Region aggregation: customers + order share per city.
        const regionMap = new Map<string, { customers: number; orders: number; revenue: number }>();
        for (const r of rows) {
            const city = r.city || 'Unknown';
            const cur = regionMap.get(city) || { customers: 0, orders: 0, revenue: 0 };
            cur.customers += 1;
            cur.orders += r.purchaseCount;
            cur.revenue += r.totalSpent;
            regionMap.set(city, cur);
        }
        const regions = [...regionMap.entries()].map(([name, v]) => ({
            name,
            customers: v.customers,
            orders: v.orders,
            revenue: Math.round(v.revenue * 100) / 100,
        }));

        const totalSpent = rows.reduce((a, r) => a + r.totalSpent, 0);

        return NextResponse.json({
            customers: rows,
            bestCustomers,
            regions,
            stats: {
                storeId: storeId || null,
                customerCount: rows.length,
                orderCount: rows.reduce((a, r) => a + r.purchaseCount, 0),
                unitsSold: rows.reduce((a, r) => a + r.unitsPurchased, 0),
                totalRevenue: Math.round(totalSpent * 100) / 100,
            },
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}