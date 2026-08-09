import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const storeId = url.searchParams.get('storeId');

        const where = storeId ? { storeId } : {};
        const storeWhere = storeId ? { storeId, quantity: { gt: 0 } } : { quantity: { gt: 0 } };

        const [items, products, orders] = await Promise.all([
            prisma.storeOrderItem.findMany({
                where: storeWhere,
                select: {
                    productName: true,
                    productId: true,
                    quantity: true,
                    unitPrice: true,
                    orderDate: true,
                },
            }),
            prisma.storeProduct.findMany({
                where,
                select: {
                    name: true,
                    category: true,
                    price: true,
                    soldCount: true,
                    revenue: true,
                    stock: true,
                },
            }),
            storeId
                ? prisma.orderEvent.findMany({
                      where,
                      select: { amount: true, orderDate: true },
                  })
                : [],
        ]);

        // ---- Time series (daily units + revenue) ----
        const days = new Map<string, { date: string; units: number; revenue: number }>();
        for (const it of items) {
            const d = it.orderDate ? new Date(it.orderDate) : new Date();
            const key = d.toISOString().slice(0, 10);
            const cur = days.get(key) || { date: key, units: 0, revenue: 0 };
            cur.units += it.quantity;
            cur.revenue += (it.unitPrice || 0) * it.quantity;
            days.set(key, cur);
        }
        const salesSeries = [...days.entries()]
            .map(([k, v]) => ({ ...v }))
            .sort((a, b) => a.date.localeCompare(b.date));

        // ---- Category share ----
        const catMap = new Map<string, { units: number; revenue: number }>();
        for (const p of products) {
            const cat = p.category || 'uncategorized';
            const cur = catMap.get(cat) || { units: 0, revenue: 0 };
            cur.units += p.soldCount;
            cur.revenue += p.revenue || 0;
            catMap.set(cat, cur);
        }
        const categoryShare = [...catMap.entries()].map(([name, v]) => ({
            name,
            units: v.units,
            revenue: Math.round(v.revenue * 100) / 100,
        }));

        // ---- Top products by revenue / units ----
        const topByUnits = [...products]
            .sort((a, b) => b.soldCount - a.soldCount)
            .slice(0, 8)
            .map((p) => ({
                name: p.name,
                units: p.soldCount,
                revenue: Math.round((p.revenue || 0) * 100) / 100,
            }));

        const topByRevenue = [...products]
            .sort((a, b) => (b.revenue || 0) - (a.revenue || 0))
            .slice(0, 8)
            .map((p) => ({
                name: p.name,
                units: p.soldCount,
                revenue: Math.round((p.revenue || 0) * 100) / 100,
            }));

        // ---- Stock health ----
        const totalProducts = products.length;
        const inStock = products.filter((p) => p.stock).length;

        // ---- AOV + totals ----
        const totalUnits = items.reduce((a, i) => a + i.quantity, 0);
        const totalRevenue = items.reduce((a, i) => a + (i.unitPrice || 0) * i.quantity, 0);
        const totalOrders = orders.length;
        const avgOrderValue = totalOrders ? totalRevenue / totalOrders : 0;

        // ---- Best sellers by line items sold ----
        const productUnits = new Map<string, number>();
        for (const it of items) {
            const key = it.productName || it.productId || 'unknown';
            productUnits.set(key, (productUnits.get(key) || 0) + it.quantity);
        }
        const bestSellingProducts = [...productUnits.entries()]
            .map(([name, units]) => ({ name, units }))
            .sort((a, b) => b.units - a.units)
            .slice(0, 8);

        return NextResponse.json({
            stats: {
                totalUnits: totalUnits,
                totalRevenue: Math.round(totalRevenue * 100) / 100,
                totalOrders,
                avgOrder: Math.round(avgOrderValue * 100) / 100,
                productCount: totalProducts,
                inStock,
                outOfStock: Math.max(0, totalProducts - inStock),
            },
            salesSeries,
            categoryShare,
            topByUnits,
            topByRevenue,
            bestSellingProducts,
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}