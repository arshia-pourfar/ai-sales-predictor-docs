import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const filter = searchParams.get('filter') || 'all';
        const page = parseInt(searchParams.get('page') || '1');
        const search = searchParams.get('search') || '';

        const where: any = {};
        if (filter === 'purchased') where.purchased = true;
        else if (filter === 'browsing') where.purchased = false;
        else if (filter === 'unlabeled') where.purchased = null;

        if (search) where.id = { contains: search };

        const [sessions, total] = await Promise.all([
            prisma.session.findMany({
                where,
                take: 20,
                skip: (page - 1) * 20,
                orderBy: { startTime: 'desc' },
                include: { featureVector: true },
            }),
            prisma.session.count({ where }),
        ]);

        return NextResponse.json({
            sessions,
            total,
            page,
            totalPages: Math.ceil(total / 20),
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}