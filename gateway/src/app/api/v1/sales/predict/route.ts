import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:8000';

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { session_id } = body;

        if (!session_id) {
            return NextResponse.json({ error: 'session_id is required' }, { status: 400 });
        }

        const session = await prisma.featureVector.findUnique({
            where: { sessionId: session_id },
        });

        if (!session) {
            return NextResponse.json({ error: 'No feature vector found for session' }, { status: 404 });
        }

        const features = {
            totalClicks: session.totalClicks,
            uniqueClickTargets: session.uniqueClickTargets,
            priceRelatedClicks: session.priceRelatedClicks,
            reviewRelatedClicks: session.reviewRelatedClicks,
            avgMouseSpeed: session.avgMouseSpeed,
            maxMouseSpeed: session.maxMouseSpeed,
            mouseHesitationRatio: session.mouseHesitationRatio,
            maxScrollDepth: session.maxScrollDepth,
            scrollCount: session.scrollCount,
            totalHoverCount: session.totalHoverCount,
            avgHoverDuration: session.avgHoverDuration,
            durationSeconds: session.durationSeconds,
            clicksPerMinute: session.clicksPerMinute,
        };

        let prediction: any = null;
        try {
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            const aiResponse = await fetch(`${AI_ENGINE_URL}/api/v1/predict`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ features }),
                signal: controller.signal,
            });
            clearTimeout(timeout);
            prediction = await aiResponse.json();
        } catch (e: any) {
            console.log('Engine unavailable, using rule-based fallback:', e.message);
            prediction = {
                purchase_probability: Math.min(
                    1,
                    Math.max(0, features.durationSeconds * 0.002 + features.priceRelatedClicks * 0.02)
                ),
                intent: features.durationSeconds > 120 ? 'ready_to_buy' : 'browsing',
                confidence: 0.5,
            };
        }

        const saved = await prisma.prediction.create({
            data: {
                sessionId: session_id,
                intent: prediction?.intent || 'browsing',
                confidence: prediction?.confidence ?? 0,
                purchaseProbability: prediction?.purchase_probability ?? 0,
                modelUsed: prediction?.modelUsed || 'rule-based',
                decisionStage: 'predicted',
                category: null,
                estimatedBudget: null,
            },
        });

        return NextResponse.json({
            sessionId: session_id,
            purchase_probability: saved.purchaseProbability,
            intent: saved.intent,
            confidence: saved.confidence,
            predictionId: saved.id,
        });
    } catch (error: any) {
        console.error('Predict error:', error.message);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }
}