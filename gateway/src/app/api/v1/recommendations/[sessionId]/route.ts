import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:8000';

interface RouteContext {
    params: Promise<{ sessionId: string }>;
}

export async function GET(request: Request, { params }: RouteContext) {
    try {
        const { sessionId } = await params;
        const featureVector = await prisma.featureVector.findUnique({
            where: { sessionId },
        });

        const userBehavior: any = {
            sessionId,
            totalClicks: featureVector?.totalClicks || 0,
            uniqueClickTargets: featureVector?.uniqueClickTargets || 0,
            priceRelatedClicks: featureVector?.priceRelatedClicks || 0,
            reviewRelatedClicks: featureVector?.reviewRelatedClicks || 0,
            durationSeconds: featureVector?.durationSeconds || 0,
            clicksPerMinute: featureVector?.clicksPerMinute || 0,
            deviceType: featureVector?.deviceType || 'desktop',
        };

        let recommendations: any[] = [];
        const limit = Number(new URL(request.url).searchParams.get('limit') || '3');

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

        return NextResponse.json({
            sessionId,
            recommendations,
            fallback: recommendations.length === 0,
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}