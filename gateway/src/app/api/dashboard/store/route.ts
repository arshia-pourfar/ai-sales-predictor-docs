import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const storeId = url.searchParams.get('storeId');

        const stores = await prisma.storeConnection.findMany({
            orderBy: { createdAt: 'asc' },
            select: {
                id: true,
                storeId: true,
                databaseName: true,
                databaseType: true,
                lastSyncStatus: true,
                lastSyncAt: true,
                isActive: true,
            },
        });

        const where = storeId ? { storeId } : {};

        const [products, productStats] = await Promise.all([
            prisma.storeProduct.findMany({
                where,
                orderBy: [{ soldCount: 'desc' }, { revenue: 'desc' }],
                select: {
                    id: true,
                    storeId: true,
                    externalId: true,
                    name: true,
                    price: true,
                    category: true,
                    image: true,
                    stock: true,
                    soldCount: true,
                    revenue: true,
                },
            }),
            storeId
                ? prisma.storeProduct.aggregate({
                      where,
                      _count: true,
                      _sum: { soldCount: true, revenue: true },
                  })
                : null,
        ]);

        const productCount = storeId && productStats ? productStats._count : products.length;
        const totalSold = (productStats?._sum?.soldCount as number) ?? products.reduce((a, p) => a + p.soldCount, 0);
        const totalRevenue = (productStats?._sum?.revenue as number) ?? products.reduce((a, p) => a + p.revenue, 0);

        const orders = storeId
            ? await prisma.orderEvent.aggregate({
                  where: { storeId },
                  _count: true,
                  _sum: { amount: true },
              })
            : null;

        return NextResponse.json({
            stores,
            products,
            stats: {
                storeId: storeId || null,
                productCount,
                totalSold,
                totalRevenue: Math.round(totalRevenue * 100) / 100,
                orderCount: orders?._count ?? 0,
                orderRevenue: orders ? Math.round((orders._sum.amount || 0) * 100) / 100 : 0,
            },
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}