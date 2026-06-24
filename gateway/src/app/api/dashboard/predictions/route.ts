import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
    try {
        const predictions = await prisma.prediction.findMany({
            take: 50,
            orderBy: { createdAt: 'desc' },
        });
        return NextResponse.json({ predictions });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}