import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:8000';

export async function POST(request: Request) {
    try {
        const body = await request.json();
        console.log('📥 Received:', {
            session: body.session_id,
            clicks: body.total_clicks || body.clicks?.length || 0,
            hovers: body.total_hovers || body.hover_samples?.length || 0,
            duration: body.duration_seconds || 0,
        });

        // ===== ۱. ذخیره Session (با هویت / سیگنال‌ها) =====
        const visitor = body.visitor_id || body.visitorId || null;
        const rawSignals = Array.isArray(body.signals) ? body.signals : [];
        // AI نمی‌تواند خرید را به‌درستی حدس بزند؛ outcome بر اساس سیگنال‌های فانل + orderId.
        const outcome = await computeOutcome(body.session_id, body, rawSignals, prisma);
        await prisma.session.upsert({
            where: { id: body.session_id },
            update: {
                endTime: new Date(),
                visitorId: String(visitor || '') || undefined,
                signals: rawSignals.length ? (rawSignals as any) : undefined,
                signalsCount: rawSignals.length || undefined,
                outcome: outcome || undefined,
                customerId: body.customer_id || body.customerId || body.user_id || body.visitorId || undefined,
            },
            create: {
                id: body.session_id,
                startTime: body.start_time ? new Date(body.start_time) : new Date(),
                endTime: body.end_time ? new Date(body.end_time) : new Date(),
                ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
                userAgent: request.headers.get('user-agent') || 'unknown',
                customerId: body.customer_id || body.customerId || body.user_id || body.visitorId || null,
                visitorId: visitor,
                signals: rawSignals.length ? (rawSignals as any) : undefined,
                signalsCount: rawSignals.length,
                outcome,
            },
        });

        // ===== ۲. ذخیره کلیک‌ها =====
        const clicks = body.clicks || [];
        for (const click of clicks.slice(0, 50)) {
            await prisma.mouseEvent.create({
                data: {
                    sessionId: body.session_id,
                    eventType: 'click',
                    x: click.x || 0,
                    y: click.y || 0,
                    target: `${click.tag || ''}: ${(click.text || '').substring(0, 100)}`,
                    timestamp: click.time ? new Date(click.time) : new Date(),
                },
            });
        }

        // ===== ۳. ذخیره hover ها =====
        const hovers = body.hover_samples || [];
        for (const hover of hovers.slice(0, 20)) {
            await prisma.mouseEvent.create({
                data: {
                    sessionId: body.session_id,
                    eventType: 'hover',
                    x: 0, y: 0,
                    target: `${hover.tag || ''}: ${(hover.text || '').substring(0, 100)} (${hover.duration_ms || 0}ms)`,
                    timestamp: hover.time ? new Date(hover.time) : new Date(),
                },
            });
        }

        // ⭐ ===== ۴. ذخیره Feature Vector =====
        if (body.features) {
            try {
                await prisma.featureVector.upsert({
                    where: { sessionId: body.session_id },
                    update: {
                        totalClicks: body.features.total_clicks || body.total_clicks || 0,
                        uniqueClickTargets: body.features.unique_click_targets || 0,
                        priceRelatedClicks: body.features.price_related_clicks || 0,
                        reviewRelatedClicks: body.features.review_related_clicks || 0,
                        avgMouseSpeed: body.features.avg_mouse_speed || 0,
                        maxMouseSpeed: body.features.max_mouse_speed || 0,
                        mouseHesitationRatio: body.features.mouse_hesitation_ratio || 0,
                        maxScrollDepth: body.features.max_scroll_depth || body.max_scroll_depth || 0,
                        scrollCount: body.features.scroll_count || 0,
                        totalHoverCount: body.features.total_hover_count || body.total_hovers || 0,
                        avgHoverDuration: body.features.avg_hover_duration || 0,
                        maxHoverDuration: body.features.max_hover_duration || 0,
                        durationSeconds: body.features.duration_seconds || body.duration_seconds || 0,
                        clicksPerMinute: body.features.clicks_per_minute || 0,
                        isMobile: body.features.is_mobile || false,
                        deviceType: body.features.device_type || 'desktop',
                    },
                    create: {
                        sessionId: body.session_id,
                        totalClicks: body.features.total_clicks || body.total_clicks || 0,
                        uniqueClickTargets: body.features.unique_click_targets || 0,
                        priceRelatedClicks: body.features.price_related_clicks || 0,
                        reviewRelatedClicks: body.features.review_related_clicks || 0,
                        avgMouseSpeed: body.features.avg_mouse_speed || 0,
                        maxMouseSpeed: body.features.max_mouse_speed || 0,
                        mouseHesitationRatio: body.features.mouse_hesitation_ratio || 0,
                        maxScrollDepth: body.features.max_scroll_depth || body.max_scroll_depth || 0,
                        scrollCount: body.features.scroll_count || 0,
                        totalHoverCount: body.features.total_hover_count || body.total_hovers || 0,
                        avgHoverDuration: body.features.avg_hover_duration || 0,
                        maxHoverDuration: body.features.max_hover_duration || 0,
                        durationSeconds: body.features.duration_seconds || body.duration_seconds || 0,
                        clicksPerMinute: body.features.clicks_per_minute || 0,
                        isMobile: body.features.is_mobile || false,
                        deviceType: body.features.device_type || 'desktop',
                    },
                });
                console.log('💾 FeatureVector saved');
            } catch (e: any) {
                console.log('⚠️ FeatureVector save failed:', e.message);
            }
        }

        // ===== ۵. ذخیره Prediction اولیه =====
        await prisma.prediction.create({
            data: {
                sessionId: body.session_id,
                intent: body.pattern || 'collecting',
                confidence: body.interest_score || 0,
                category: body.hot_zones?.join(',') || null,
            },
        });

        // ===== ۶. ارسال به FastAPI =====
        let deepAnalysis = null;
        try {
            console.log('📤 Sending to AI Engine...');
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), 5000);
            const apiKey = body.api_key || '';

            const aiResponse = await fetch(`${AI_ENGINE_URL}/api/v1/behavior/collect`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    ...(apiKey ? { 'X-API-Key': apiKey } : {}),
                },
                body: JSON.stringify(body),
                signal: controller.signal,
            });
            clearTimeout(timeout);

            if (aiResponse.ok) {
                deepAnalysis = await aiResponse.json();
                const a = deepAnalysis?.analysis?.intent;
                console.log('🧠 AI Engine:', { probability: a?.purchase_probability, stage: a?.decision_stage });

                if (deepAnalysis?.analysis) {
                    await prisma.prediction.create({
                        data: {
                            sessionId: body.session_id,
                            intent: a?.decision_stage || 'unknown',
                            confidence: a?.purchase_probability || 0,
                            category: a?.estimated_budget || null,
                            modelUsed: deepAnalysis.analysis.model_used || 'rule-based',
                            purchaseProbability: a?.purchase_probability,
                            decisionStage: a?.decision_stage,
                            estimatedBudget: a?.estimated_budget,
                            mousePattern: deepAnalysis.analysis.behavior?.mouse_pattern,
                            deviceType: deepAnalysis.analysis.behavior?.device_type,
                        },
                    });
                }
            }
        } catch (e: any) {
            console.log(e.name === 'AbortError' ? '⚠️ AI Engine timeout' : '⚠️ AI Engine offline');
        }

        return NextResponse.json({
            status: 'success',
            data: {
                session_id: body.session_id,
                saved: { clicks: clicks.length, hovers: hovers.length },
                ai_analysis: deepAnalysis?.analysis || null,
                ai_available: !!deepAnalysis,
            },
        });
    } catch (error: any) {
        console.error('❌ Error:', error.message);
        return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
    }
}

// ===== Outcome تعیین (فانل واقعی + خرید = سازگار با مدل ML) =====
async function computeOutcome(sessionId: string, body: any, signals: any[], prisma: any): Promise<string | undefined> {
    const types = new Set((signals || []).map((s: any) => s.type));

    if (body.orderId || body.purchased) return 'purchased';

    // پیش‌بینی AI (اگر Engine آنلاین بود) از body آمده؛ فعلاً simplicio:
    if (types.has('add_to_cart')) return 'added_to_cart';
    if (types.has('checkout_start')) return 'checkout_started';
    if (types.has('price_hunt')) return 'discount_hunter';
    if (types.has('search')) return 'searching';
    return 'browsing';
}