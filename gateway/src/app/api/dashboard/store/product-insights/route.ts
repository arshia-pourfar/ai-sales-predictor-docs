import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const storeId = url.searchParams.get('storeId');
        const productId = url.searchParams.get('productId');

        if (!storeId || !productId) {
            return NextResponse.json(
                { error: 'storeId and productId are required' },
                { status: 400 }
            );
        }

        const product = await prisma.storeProduct.findUnique({
            where: { storeId_externalId: { storeId, externalId: productId } },
        });
        if (!product) {
            return NextResponse.json({ error: 'Product not found' }, { status: 404 });
        }

        // Raw order lines for this product.
        const lines = await prisma.storeOrderItem.findMany({
            where: { storeId, productId },
            select: {
                externalOrderId: true,
                customerId: true,
                quantity: true,
                unitPrice: true,
                orderDate: true,
            },
            orderBy: { orderDate: 'desc' },
        });

        // Resolve buyer profiles (name + city).
        const customerIds = [...new Set(lines.map((l) => l.customerId || '').filter(Boolean))];
        const profiles = customerIds.length
            ? await prisma.customerProfile.findMany({
                  where: { storeId, externalCustomerId: { in: customerIds } },
                  select: { externalCustomerId: true, name: true, email: true, city: true },
              })
            : [];
        const profileMap = new Map(profiles.map((p) => [p.externalCustomerId, p]));

        const buyerMap = new Map<string, Buyer>();
        for (const l of lines) {
            const cid = l.customerId || '';
            const p = profileMap.get(cid);
            const key = cid || `anon-${l.externalOrderId}`;
            const cur =
                buyerMap.get(key) ||
                ({
                    externalCustomerId: cid,
                    name: p?.name || p?.email || 'Anonymous',
                    email: p?.email || '',
                    city: p?.city || 'Unknown',
                    quantity: 0,
                    revenue: 0,
                    orders: 0,
                } as Buyer);
            cur.quantity += l.quantity;
            cur.revenue += (l.unitPrice || 0) * l.quantity;
            cur.orders += 1;
            buyerMap.set(key, cur);
        }
        const buyers: Buyer[] = [...buyerMap.values()].sort((a, b) => b.quantity - a.quantity);

        // Region breakdown.
        const cityMap = new Map<string, { customers: number; units: number; revenue: number }>();
        for (const b of buyers) {
            const city = b.city || 'Unknown';
            const cur = cityMap.get(city) || { customers: 0, units: 0, revenue: 0 };
            cur.customers += 1;
            cur.units += b.quantity;
            cur.revenue += b.revenue;
            cityMap.set(city, cur);
        }
        const regions = [...cityMap.entries()].map(([name, v]) => ({ name, ...v }));

        const totalUnits = lines.reduce((a, l) => a + l.quantity, 0);
        const totalOrders = new Set(lines.map((l) => l.externalOrderId)).size;
        const storeOrders = await prisma.orderEvent.count({ where: { storeId } });
        const orderSharePct = storeOrders ? Math.round((totalOrders / storeOrders) * 1000) / 10 : 0;

        return NextResponse.json({
            product: {
                storeId,
                externalId: productId,
                name: product.name,
                price: product.price,
                category: product.category,
                soldCount: product.soldCount,
                revenue: product.revenue,
            },
            buyers,
            regions,
            stats: {
                totalUnits,
                totalOrders,
                storeOrderCount: storeOrders,
                orderSharePct,
            },
            ai: {
                model: 'rule-based',
                notes: ['AI engine will refine these signals.'],
                signals: _buildSignals(buyers, regions),
            },
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

interface Buyer {
    externalCustomerId: string;
    name: string;
    email: string;
    city: string;
    quantity: number;
    revenue: number;
    orders: number;
}

function _buildSignals(buyers: Buyer[], regions: { name: string; customers: number; units: number; revenue: number }[]) {
    const totalBuyers = buyers.length;
    const totalUnits = buyers.reduce((a, b) => a + b.quantity, 0);
    const topBuyerFrac = totalUnits ? Math.round(((buyers[0]?.quantity || 0) / totalUnits) * 100) : 0;
    const signals: { label: string; detail: string; tone: 'strong' | 'medium' | 'low' }[] = [];

    if (topBuyerFrac >= 50) {
        signals.push({
            label: 'Concentrated demand',
            detail: `One customer accounts for ${topBuyerFrac}% of units sold for this product.`,
            tone: 'strong',
        });
    } else if (topBuyerFrac >= 30) {
        signals.push({
            label: 'Repeat buyer activity',
            detail: `Top buyer holds ~${topBuyerFrac}% of units; a good retarget candidate.`,
            tone: 'medium',
        });
    }

    if (regions.length === 1) {
        signals.push({
            label: 'All regional demand',
            detail: `Every buyer is in ${regions[0].name}; strong regional targeting opportunity.`,
            tone: 'medium',
        });
    }

    if (totalBuyers === 1) {
        signals.push({
            label: 'Narrow base',
            detail: 'Only one distinct buyer; likely a niche or newly listed product.',
            tone: 'low',
        });
    }

    if (!signals.length) {
        signals.push({
            label: 'Broad demand',
            detail: 'Demand is spread across multiple customers and regions.',
            tone: 'low',
        });
    }

    return signals;
}