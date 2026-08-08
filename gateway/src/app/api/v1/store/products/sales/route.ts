import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireConnectorKey } from '@/lib/connector-auth';

interface ProductSale {
    external_id?: string;
    sold_count?: number;
    revenue?: number | null;
}

export async function POST(request: Request) {
    const unauthorized = requireConnectorKey(request);
    if (unauthorized) return unauthorized;

    try {
        const body = await request.json();
        const { store_id, sales }: { store_id?: string; sales?: ProductSale[] } = body;

        if (!store_id || !Array.isArray(sales)) {
            return NextResponse.json(
                { error: 'store_id and sales[] are required' },
                { status: 400 }
            );
        }

        let updated = 0;
        const errors: string[] = [];

        for (const s of sales) {
            const externalId = String(s.external_id ?? '');
            if (!externalId) {
                errors.push('sale missing external_id');
                continue;
            }
            const sold = Number(s.sold_count ?? 0);
            const storeId = String(store_id);
            try {
                const existing = await prisma.storeProduct.findUnique({
                    where: { storeId_externalId: { storeId, externalId } },
                });
                if (!existing) {
                    // No product row yet → create a placeholder so best-sellers
                    // appear even if products haven't synced.
                    await prisma.storeProduct.create({
                        data: {
                            storeId,
                            externalId,
                            name: '(unknown product)',
                            soldCount: sold,
                            revenue: Number(s.revenue ?? 0),
                        },
                    });
                } else {
                    await prisma.storeProduct.update({
                        where: { id: existing.id },
                        data: {
                            soldCount: sold,
                            revenue: s.revenue != null ? Number(s.revenue) : existing.revenue,
                        },
                    });
                }
                updated += 1;
            } catch (e: any) {
                errors.push(`sales ${externalId}: ${e.message}`);
            }
        }

        return NextResponse.json({
            success: errors.length === 0,
            updated,
            total: updated,
            errors,
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}