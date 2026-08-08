import { NextResponse } from 'next/server';

const CONNECTOR_URL = process.env.CONNECTOR_URL || 'http://connector:7000';

interface ConnectorConn {
    id: string;
    store_id: string;
    is_active: boolean;
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { storeId }: { storeId?: string } = body || {};

        // 1. Ask the connector for its saved connections (store_id -> connection_id)
        let connections: ConnectorConn[] = [];
        const statusRes = await fetch(`${CONNECTOR_URL}/api/connect/status`, {
            signal: AbortSignal.timeout(5000),
        });
        if (statusRes.ok) {
            const status = await statusRes.json();
            connections = (status.connections || []).filter((c: ConnectorConn) => c.is_active);
        }

        const targets = storeId
            ? connections.filter((c) => c.store_id === storeId)
            : connections;

        if (targets.length === 0) {
            return NextResponse.json(
                { error: storeId ? `No active connector connection for store '${storeId}'` : 'No active connector connections' },
                { status: 404 }
            );
        }

        // 2. Run a full sync (products + orders + customers + sales) per connection.
        const results = [];
        for (const conn of targets) {
            const syncRes = await fetch(`${CONNECTOR_URL}/api/sync/all`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ connection_id: conn.id }),
                signal: AbortSignal.timeout(60000),
            });
            const syncJson = await syncRes.json().catch(() => null);
            results.push({
                store_id: conn.store_id,
                connection_id: conn.id,
                ok: syncRes.ok && !!syncJson?.success,
                result: syncJson,
            });
        }

        return NextResponse.json({
            success: results.every((r) => r.ok),
            results,
        });
    } catch (e: any) {
        return NextResponse.json({ error: e.message }, { status: 500 });
    }
}