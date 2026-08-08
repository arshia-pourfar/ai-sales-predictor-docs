import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireConnectorKey } from '@/lib/connector-auth';

export async function POST(request: Request) {
    const unauthorized = requireConnectorKey(request);
    if (unauthorized) return unauthorized;

    try {
        const body = await request.json();
        const {
            connection_id,
            store_id,
            database_type,
            host,
            port,
            database_name,
            username,
            is_active,
        } = body;

        if (!store_id) {
            return NextResponse.json({ error: 'store_id is required' }, { status: 400 });
        }

        const existing = await prisma.storeConnection.findUnique({
            where: { storeId: String(store_id) },
        });

        let record;
        if (existing) {
            record = await prisma.storeConnection.update({
                where: { id: existing.id },
                data: {
                    databaseType: database_type || existing.databaseType,
                    host: host || existing.host,
                    port: port ?? existing.port,
                    databaseName: database_name || existing.databaseName,
                    username: username || existing.username,
                    isActive: is_active != null ? Boolean(is_active) : existing.isActive,
                    lastSyncStatus: existing.lastSyncStatus,
                },
            });
        } else {
            record = await prisma.storeConnection.create({
                data: {
                    storeId: String(store_id),
                    databaseType: database_type || 'postgres',
                    host: host || '',
                    port: port || 5432,
                    databaseName: database_name || '',
                    username: username || '',
                    isActive: is_active != null ? Boolean(is_active) : true,
                },
            });
        }

        return NextResponse.json({
            success: true,
            connection: record,
            message: existing ? 'Connection updated' : 'Connection registered',
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}

export async function GET(request: Request) {
    const unauthorized = requireConnectorKey(request);
    if (unauthorized) return unauthorized;

    try {
        const connections = await prisma.storeConnection.findMany({
            orderBy: { createdAt: 'desc' },
        });
        return NextResponse.json({ connections });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}