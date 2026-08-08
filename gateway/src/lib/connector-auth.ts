import { NextResponse } from 'next/server';

/**
 * Validate the shared connector secret for machine-to-machine calls from the
 * connector service (connector/ on port 7000).
 *
 * The gateway and connector share CONNECTOR_API_KEY. Requests missing or
 * mismatching the header are rejected with 401.
 */
export function requireConnectorKey(request: Request): NextResponse | null {
    const headerKey = request.headers.get('x-connector-key');
    const expected = process.env.CONNECTOR_API_KEY || 'connector-dev-key';
    if (!headerKey || headerKey !== expected) {
        return NextResponse.json({ error: 'Invalid or missing connector key' }, { status: 401 });
    }
    return null;
}