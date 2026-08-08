import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireConnectorKey } from '@/lib/connector-auth';

interface SyncProduct {
    external_id: string;
    name: string;
    price: number;
    category?: string | null;
    image_url?: string | null;
    stock?: any;
    description?: string | null;
}

export async function POST(request: Request) {
    const unauthorized = requireConnectorKey(request);
    if (unauthorized) return unauthorized;

    try {
        const body = await request.json();
        const { store_id, products }: { store_id?: string; products?: SyncProduct[] } = body;

        if (!store_id || !Array.isArray(products)) {
            return NextResponse.json(
                { error: 'store_id and products[] are required' },
                { status: 400 }
            );
        }

        let created = 0;
        let updated = 0;
        const errors: string[] = [];

        for (const p of products) {
            if (!p.external_id || !p.name) {
                errors.push(`product missing external_id/name: ${JSON.stringify(p)}`);
                continue;
            }
            const storeId = String(store_id);
            const price = Number(p.price ?? 0);
            try {
                const existing = await prisma.storeProduct.findUnique({
                    where: { storeId_externalId: { storeId, externalId: String(p.external_id) } },
                });
                if (existing) {
                    await prisma.storeProduct.update({
                        where: { id: existing.id },
                        data: {
                            name: p.name,
                            price,
                            category: p.category || existing.category,
                            image: p.image_url ?? existing.image,
                            stock: typeof p.stock === 'boolean' ? p.stock : Number(p.stock) > 0,
                            description: p.description ?? existing.description,
                        },
                    });
                    updated += 1;
                } else {
                    await prisma.storeProduct.create({
                        data: {
                            storeId,
                            externalId: String(p.external_id),
                            name: p.name,
                            price,
                            category: p.category || 'uncategorized',
                            image: p.image_url ?? null,
                            stock: typeof p.stock === 'boolean' ? p.stock : Number(p.stock) > 0,
                            description: p.description ?? null,
                        },
                    });
                    created += 1;
                }
            } catch (e: any) {
                errors.push(`product ${p.external_id}: ${e.message}`);
            }
        }

        return NextResponse.json({
            success: errors.length === 0,
            created,
            updated,
            total: created + updated,
            errors,
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}