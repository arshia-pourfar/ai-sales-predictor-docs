import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken, generateApiKey } from '@/lib/auth';

export async function GET() {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('auth_token')?.value;

        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token) as { userId: string };

        const keys = await prisma.apiKey.findMany({
            where: { userId: decoded.userId },
            orderBy: { createdAt: 'desc' },
            select: {
                id: true,
                key: true,
                name: true,
                isActive: true,
                rateLimit: true,
                dailyLimit: true,
                lastUsedAt: true,
                createdAt: true,
            },
        });

        return NextResponse.json({ keys });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        const cookieStore = await cookies();
        const token = cookieStore.get('auth_token')?.value;

        if (!token) {
            return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
        }

        const decoded = verifyToken(token) as { userId: string };
        const { name } = await request.json();

        const apiKey = await prisma.apiKey.create({
            data: {
                userId: decoded.userId,
                key: generateApiKey(),
                name: name || 'Default',
                rateLimit: 100,
                dailyLimit: 1000,
            },
        });

        return NextResponse.json({ key: apiKey.key, id: apiKey.id });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}