import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import { syncStoreProducts, syncStoreOrders } from '@/lib/store-sync';

export async function POST() {
    const cookieStore = await cookies();
    const token = cookieStore.get('auth_token')?.value;
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token) as { userId: string };
    const userId = decoded.userId;

    try {
        const productResult = await syncStoreProducts(userId);
        const orderResult = await syncStoreOrders(userId);

        const errors = [...productResult.errors, ...orderResult.errors];

        await prisma.storeConfig.update({
            where: { userId },
            data: {
                lastSyncAt: new Date(),
                lastSyncStatus: errors.length ? 'failed' : 'success',
            },
        });

        return NextResponse.json({
            success: errors.length === 0,
            products: productResult.products,
            orders: orderResult.orders,
            errors,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}