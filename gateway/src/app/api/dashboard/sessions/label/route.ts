import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function POST(request: Request) {
    try {
        const { sessionId, purchased, purchaseAmount } = await request.json();

        if (!sessionId) {
            return NextResponse.json({ error: 'sessionId required' }, { status: 400 });
        }

        await prisma.session.update({
            where: { id: sessionId },
            data: {
                purchased,
                purchaseAmount: purchaseAmount || null,
            },
        });

        return NextResponse.json({ success: true });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}