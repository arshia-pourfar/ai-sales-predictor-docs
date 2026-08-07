import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:8000';

interface RouteContext {
    params: Promise<{ productId: string }>;
}

export async function GET(request: Request, { params }: RouteContext) {
    try {
        const { productId } = await params;
        const userBehavior: any = { productId };

        const limit = Number(new URL(request.url).searchParams.get('limit') || '3');
        let recommendations: any[] = [];

        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            const res = await fetch(`${AI_ENGINE_URL}/api/v1/recommendations/personalized`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ user_behavior: userBehavior, limit }),
                signal: controller.signal,
            });
            clearTimeout(timeout);
            if (res.ok) {
                const data = await res.json();
                recommendations = data.recommendations || [];
            }
        } catch (e: any) {
            console.log('Engine recommendation unavailable:', e.message);
        }

        return NextResponse.json({ productId, recommendations });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}