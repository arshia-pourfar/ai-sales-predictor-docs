import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
    try {
        const [
            totalSessions,
            totalEvents,
            totalPredictions,
            activeUsers,
            recentSessions,
            recentPredictions,
            avgFeatures,
        ] = await Promise.all([
            prisma.session.count(),
            prisma.mouseEvent.count(),
            prisma.prediction.count(),
            prisma.user.count({ where: { isActive: true } }),
            prisma.session.findMany({
                take: 5,
                orderBy: { startTime: 'desc' },
                select: { id: true, startTime: true, purchased: true },
            }),
            prisma.prediction.findMany({
                take: 5,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    intent: true,
                    confidence: true,
                    modelUsed: true,
                    decisionStage: true,
                    purchaseProbability: true,
                },
            }),
            prisma.featureVector.aggregate({
                _avg: {
                    totalClicks: true,
                    totalHoverCount: true,
                    maxScrollDepth: true,
                    durationSeconds: true,
                },
            }),
        ]);

        return NextResponse.json({
            totalSessions,
            totalEvents,
            totalPredictions,
            activeUsers,
            recentSessions,
            recentPredictions,
            avgClicks: Math.round(avgFeatures._avg.totalClicks || 0),
            avgHovers: Math.round(avgFeatures._avg.totalHoverCount || 0),
            avgScroll: Math.round(avgFeatures._avg.maxScrollDepth || 0),
            avgDuration: Math.round(avgFeatures._avg.durationSeconds || 0),
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}