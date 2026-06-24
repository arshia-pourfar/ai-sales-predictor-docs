import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';

export async function GET() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('auth_token')?.value;

        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token) as { userId: string; role: string };

        const user = await prisma.user.findUnique({
            where: { id: decoded.userId },
            select: {
                id: true,
                email: true,
                username: true,
                fullName: true,
                role: true,
                isActive: true,
                createdAt: true,
            },
        });

        if (!user) {
            return NextResponse.json({ error: 'User not found' }, { status: 404 });
        }

        const apiKeys = await prisma.apiKey.findMany({
            where: { userId: user.id, isActive: true },
            select: {
                id: true,
                key: true,
                name: true,
                isActive: true,
                rateLimit: true,
                dailyLimit: true,
                lastUsedAt: true,
            },
        });

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const todayCalls = await prisma.usageLog.count({
            where: {
                userId: user.id,
                timestamp: { gte: today },
            },
        });

        return NextResponse.json({
            ...user,
            apiKeys,
            todayCalls,
            rateLimit: apiKeys[0]?.rateLimit || 100,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}