import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
    try {
        const [predictions, features, totalSessions, purchasedSessions] = await Promise.all([
            prisma.prediction.findMany({
                select: { intent: true, decisionStage: true, mousePattern: true, deviceType: true },
            }),
            prisma.featureVector.aggregate({
                _avg: { totalClicks: true, maxScrollDepth: true, durationSeconds: true },
            }),
            prisma.session.count(),
            prisma.session.count({ where: { purchased: true } }),
        ]);

        // Intent distribution
        const intentCounts: Record<string, number> = {};
        predictions.forEach((p) => {
            const intent = p.decisionStage || p.intent || 'unknown';
            intentCounts[intent] = (intentCounts[intent] || 0) + 1;
        });
        const intentDistribution = Object.entries(intentCounts).map(([intent, count]) => ({
            intent,
            count,
            percentage: predictions.length ? Math.round((count / predictions.length) * 100) : 0,
        }));

        // Mouse patterns
        const mouseCounts: Record<string, number> = {};
        predictions.forEach((p) => {
            const pattern = p.mousePattern || 'unknown';
            mouseCounts[pattern] = (mouseCounts[pattern] || 0) + 1;
        });
        const mousePatterns = Object.entries(mouseCounts).map(([pattern, count]) => ({
            pattern,
            count,
            percentage: predictions.length ? Math.round((count / predictions.length) * 100) : 0,
        }));

        // Devices
        const desktopCount = predictions.filter((p) => p.deviceType === 'desktop').length;
        const mobileCount = predictions.filter((p) => p.deviceType === 'mobile').length;
        const total = predictions.length || 1;

        return NextResponse.json({
            intentDistribution,
            mousePatterns,
            avgClicks: Math.round(features._avg.totalClicks || 0),
            avgScroll: Math.round(features._avg.maxScrollDepth || 0),
            avgDuration: Math.round(features._avg.durationSeconds || 0),
            conversionRate: totalSessions > 0 ? Math.round((purchasedSessions / totalSessions) * 100) : 0,
            desktopPercent: Math.round((desktopCount / total) * 100),
            mobilePercent: Math.round((mobileCount / total) * 100),
        });
    } catch (error: any) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}