'use client';
import { useEffect, useState } from 'react';
import {
    Search,
    SlidersHorizontal,
    CheckCircle,
    XCircle,
    ChevronLeft,
    ChevronRight,
    RefreshCw,
    Clock,
    MousePointerClick,
    Timer,
} from 'lucide-react';

export default function SessionsPage() {
    const [sessions, setSessions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState('all');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [message, setMessage] = useState('');

    const fetchSessions = async () => {
        setLoading(true);
        try {
            const res = await fetch(
                `/api/dashboard/sessions?filter=${filter}&page=${page}&search=${search}`
            );
            const data = await res.json();
            setSessions(data.sessions || []);
            setTotalPages(data.totalPages || 1);
        } catch (e) {
            console.error(e);
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchSessions();
    }, [filter, page]);

    const updateLabel = async (
        sessionId: string,
        purchased: boolean
    ) => {
        try {
            await fetch('/api/dashboard/sessions/label', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId, purchased }),
            });
            setMessage(
                `✅ Session marked as ${purchased ? 'purchased' : 'browsing'}`
            );
            setTimeout(() => setMessage(''), 3000);
            fetchSessions();
        } catch (e) {
            setMessage('❌ Failed to update label');
            setTimeout(() => setMessage(''), 3000);
        }
    };

    return (
        <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-white">Sessions</h1>
                    <p className="text-text-secondary mt-1">
                        Browse and label user sessions for ML training.
                    </p>
                </div>
                <button
                    onClick={fetchSessions}
                    className="flex items-center gap-2 text-sm text-accent hover:text-white transition-colors"
                >
                    <RefreshCw className="w-3 h-3" /> Refresh
                </button>
            </div>

            {message && (
                <div className="bg-green-900/20 border border-green-800 rounded-xl p-3 mb-4 text-green-400 text-sm flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    {message}
                </div>
            )}

            {/* Filters */}
            <div className="flex flex-col sm:flex-row gap-3 mb-6">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <input
                        type="text"
                        placeholder="Search by session ID..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && fetchSessions()}
                        className="w-full bg-bg-secondary border border-border-primary rounded-lg pl-10 pr-4 py-2 text-white text-sm focus:outline-none focus:border-accent"
                    />
                </div>
                <div className="relative">
                    <SlidersHorizontal className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                        className="appearance-none bg-bg-secondary border border-border-primary rounded-lg pl-10 pr-8 py-2 text-white text-sm focus:outline-none focus:border-accent cursor-pointer"
                    >
                        <option value="all">All Sessions</option>
                        <option value="purchased">Purchased</option>
                        <option value="converted">Converted (led to buy)</option>
                        <option value="browsing">Browsing Only</option>
                        <option value="unlabeled">Unlabeled</option>
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-4">
                    <div className="relative">
                        <div className="w-10 h-10 border-4 border-accent/30 rounded-full" />
                        <div className="absolute top-0 w-10 h-10 border-4 border-transparent border-t-accent rounded-full animate-spin" />
                    </div>
                    <p className="text-text-secondary text-sm">Loading sessions...</p>
                </div>
            ) : sessions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 gap-4 bg-bg-secondary border border-border-primary rounded-xl">
                    <div className="p-4 bg-bg-primary rounded-full">
                        <MousePointerClick className="w-8 h-8 text-gray-500" />
                    </div>
                    <p className="text-gray-400 font-medium">No sessions found</p>
                    <p className="text-gray-500 text-sm">
                        {filter !== 'all'
                            ? 'Try changing the filter'
                            : 'Sessions will appear here once users visit your store'}
                    </p>
                </div>
            ) : (
                <>
                    <div className="bg-bg-secondary border border-border-primary rounded-xl overflow-hidden">
                        <table className="w-full">
                            <thead>
                                <tr className="border-b border-border-primary bg-bg-primary/50">
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        Session ID
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        Customer
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        Funnel
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        <span className="flex items-center gap-1">
                                            <Clock className="w-3 h-3" /> Time
                                        </span>
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        <span className="flex items-center gap-1">
                                            <Timer className="w-3 h-3" /> Duration
                                        </span>
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        Clicks
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        Hovers
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        Status
                                    </th>
                                    <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                        Label
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {sessions.map((session) => (
                                    <tr
                                        key={session.id}
                                        className="border-b border-border-primary hover:bg-bg-primary/50 transition-colors"
                                    >
                                        <td className="p-4">
                                            <code className="text-green-400 text-xs font-mono">
                                                {session.id?.substring(0, 16)}...
                                            </code>
                                            {session.labelSource === 'auto' && (
                                                <span className="ml-1 inline-flex items-center text-[10px] px-1.5 py-0.5 rounded bg-blue-900/40 text-blue-300 font-medium">
                                                    auto
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-4 text-white text-sm">
                                            {session.customerId
                                                ? session.customerId
                                                : <span className="text-text-secondary">—</span>}
                                        </td>
                                        <td className="p-4">
                                            {session.outcome ? (
                                                <span
                                                    className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${
                                                        session.outcome === 'purchased'
                                                            ? 'bg-green-900/30 text-green-400'
                                                            : ['added_to_cart', 'checkout_started', 'discount_hunter', 'searching'].includes(session.outcome)
                                                                ? 'bg-purple-900/30 text-purple-300'
                                                                : 'bg-blue-900/30 text-blue-300'
                                                        }`}
                                                >
                                                    {session.outcome}
                                                    {session.signalsCount ? ` · ${session.signalsCount} signals` : ''}
                                                </span>
                                            ) : (
                                                <span className="text-text-secondary text-sm">—</span>
                                            )}
                                        </td>
                                        <td className="p-4 text-white text-sm">
                                            {new Date(session.startTime).toLocaleString()}
                                        </td>
                                        <td className="p-4 text-white text-sm">
                                            {session.featureVector?.durationSeconds || 0}s
                                        </td>
                                        <td className="p-4 text-white text-sm font-mono">
                                            {session.featureVector?.totalClicks || 0}
                                        </td>
                                        <td className="p-4 text-white text-sm font-mono">
                                            {session.featureVector?.totalHoverCount || 0}
                                        </td>
                                        <td className="p-4">
                                            <div className="flex flex-wrap gap-2">
                                                <span
                                                    className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${session.purchased === true
                                                            ? 'bg-green-900/30 text-green-400'
                                                            : session.purchased === false
                                                                ? 'bg-yellow-900/30 text-yellow-400'
                                                                : 'bg-gray-800 text-gray-400'
                                                        }`}
                                                >
                                                    {session.purchased === true
                                                        ? 'Purchased'
                                                        : session.purchased === false
                                                            ? 'Browsing'
                                                            : 'Unlabeled'}
                                                </span>
                                                {session.converted && (
                                                    <span className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-purple-900/30 text-purple-300 font-medium">
                                                        ← led to purchase
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <div className="flex gap-2">
                                                <button
                                                    onClick={() => updateLabel(session.id, true)}
                                                    className="flex items-center gap-1 text-green-400 hover:text-green-300 text-xs bg-green-900/20 hover:bg-green-900/40 px-2 py-1 rounded transition-colors"
                                                >
                                                    <CheckCircle className="w-3 h-3" /> Bought
                                                </button>
                                                <button
                                                    onClick={() => updateLabel(session.id, false)}
                                                    className="flex items-center gap-1 text-red-400 hover:text-red-300 text-xs bg-red-900/20 hover:bg-red-900/40 px-2 py-1 rounded transition-colors"
                                                >
                                                    <XCircle className="w-3 h-3" /> Browsing
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    <div className="flex justify-between items-center mt-4">
                        <p className="text-text-secondary text-sm">
                            Page {page} of {totalPages}
                        </p>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                disabled={page === 1}
                                className="flex items-center gap-1 bg-bg-secondary border border-border-primary px-4 py-2 rounded-lg text-white text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-border-primary transition-colors"
                            >
                                <ChevronLeft className="w-4 h-4" /> Previous
                            </button>
                            <button
                                onClick={() => setPage((p) => p + 1)}
                                disabled={page >= totalPages}
                                className="flex items-center gap-1 bg-bg-secondary border border-border-primary px-4 py-2 rounded-lg text-white text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-border-primary transition-colors"
                            >
                                Next <ChevronRight className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}