'use client';
import { useEffect, useState } from 'react';
import {
    TrendingUp,
    DollarSign,
    ShoppingCart,
    Package,
    BarChart3,
    PieChart,
    LayoutGrid,
    Trophy,
    AlertTriangle,
    PackageX,
    Store,
    ChevronDown,
    RefreshCw,
} from 'lucide-react';

interface SeriesPoint {
    date: string;
    units: number;
    revenue: number;
}

interface CategoryShare {
    name: string;
    units: number;
    revenue: number;
}

interface ProductRow {
    name: string;
    units: number;
    revenue: number;
}

interface Stats {
    totalUnits: number;
    totalRevenue: number;
    totalOrders: number;
    avgOrder: number;
    productCount: number;
    inStock: number;
    outOfStock: number;
}

interface AnalyticsData {
    stats: Stats;
    salesSeries: SeriesPoint[];
    categoryShare: CategoryShare[];
    topByUnits: ProductRow[];
    topByRevenue: ProductRow[];
    bestSellingProducts: { name: string; units: number }[];
}

const PALETTE = [
    '#8b5cf6',
    '#22d3ee',
    '#f59e0b',
    '#34d399',
    '#f472b6',
    '#60a5fa',
    '#f87171',
    '#a3e635',
    '#c084fc',
    '#2dd4bf',
];

export default function ProductSalesAnalyticsPage() {
    const [data, setData] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState<'day' | 'week'>('day');

    const load = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/dashboard/product-sales-analytics');
            const json = await res.json();
            if (json.error) {
                setError(json.error);
            } else {
                setData(json);
                setError('');
            }
        } catch (e) {
            setError('Failed to load product analytics');
        }
        setLoading(false);
    };

    useEffect(() => {
        load();
    }, []);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <div className="relative">
                    <div className="w-12 h-12 border-4 border-accent/30 rounded-full" />
                    <div className="absolute top-0 w-12 h-12 border-4 border-transparent border-t-accent rounded-full animate-spin" />
                </div>
                <p className="text-text-secondary text-sm">Crunching product metrics...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4 text-red-400">
                <p>{error}</p>
                <button onClick={load} className="text-sm text-accent hover:underline">
                    Try again
                </button>
            </div>
        );
    }

    const s = data?.stats;
    const series = data?.salesSeries || [];
    const maxUnits = Math.max(1, ...series.map((p) => p.units));
    const maxRevenue = Math.max(1, ...series.map((p) => p.revenue));
    const catTotalUnits = (data?.categoryShare || []).reduce((a, c) => a + c.units, 0) || 1;
    const catTotalRevenue = (data?.categoryShare || []).reduce((a, c) => a + c.revenue, 0) || 1;

    return (
        <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                        <BarChart3 className="w-7 h-7 text-accent" />
                        Products & Sales Analytics
                    </h1>
                    <p className="text-text-secondary mt-1">
                        Sales trends, category share and product performance across your stores.
                    </p>
                </div>
                <button
                    onClick={load}
                    className="flex items-center gap-2 text-sm text-accent hover:text-white transition-colors"
                >
                    <RefreshCw className="w-3 h-3" /> Refresh
                </button>
            </div>

            {/* KPI cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <Kpi icon={ShoppingCart} label="Units Sold" value={s?.totalUnits || 0} />
                <Kpi icon={DollarSign} label="Revenue" value={`$${(s?.totalRevenue || 0).toLocaleString()}`} />
                <Kpi icon={TrendingUp} label="Average Order Value" value={`$${(s?.avgOrder || 0).toLocaleString()}`} />
                <Kpi icon={Package} label="Products" value={s?.productCount || 0} sub={`${s?.inStock || 0} in stock`} />
            </div>

            {/* Sales over time */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 mb-8">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-accent" />
                        Sales Trend
                    </h2>
                    <div className="flex items-center gap-1 text-xs">
                        {(['day', 'week'] as const).map((k) => (
                            <button
                                key={k}
                                onClick={() => setPage(k)}
                                className={`px-3 py-1 rounded-md transition-colors capitalize ${
                                    page === k
                                        ? 'bg-accent text-white'
                                        : 'bg-bg-primary text-text-secondary hover:text-white'
                                }`}
                            >
                                {k === 'day' ? 'Daily' : 'Hourly'}
                            </button>
                        ))}
                    </div>
                </div>
                {series.length === 0 ? (
                    <p className="text-gray-500 text-sm text-center py-8">
                        No sales data yet. Sync order items to populate the trend.
                    </p>
                ) : (
                    <div className="flex items-end gap-1 sm:gap-2 h-48">
                        {series.map((p) => {
                            const h = Math.max(6, Math.round((p.units / maxUnits) * 100));
                            const revFrac = (p.revenue / maxRevenue) * 100;
                            return (
                                <div key={p.date} className="flex flex-col items-center gap-1 flex-1 min-w-0">
                                    <div className="w-full flex flex-col justify-end gap-0.5 flex-1">
                                        <div
                                            className="w-full bg-accent/85 rounded-t rounded-b-sm transition-all"
                                            style={{ height: `${h}%` }}
                                            title={`${p.date}: ${p.units} units`}
                                        />
                                        <div
                                            className="w-full bg-amber-400/80 rounded"
                                            style={{ height: `${Math.max(2, revFrac * 0.5)}%` }}
                                            title={`${p.date}: $${p.revenue}`}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-4 text-xs text-text-secondary">
                    <span>
                        <span className="inline-block w-2 h-2 rounded-full bg-accent mr-1" /> Units
                    </span>
                    <span>
                        <span className="inline-block w-2 h-2 rounded-full bg-amber-400 mr-1" /> Revenue
                    </span>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* Category share */}
                <section className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                        <PieChart className="w-4 h-4 text-accent" />
                        Category Share
                    </h2>
                    {!data?.categoryShare?.length ? (
                        <p className="text-gray-500 text-sm text-center py-6">
                            No product categories yet.
                        </p>
                    ) : (
                        <>
                            {data.categoryShare.map((c, i) => (
                                <div key={c.name} className="mb-4">
                                    <div className="flex justify-between text-sm mb-1">
                                        <span className="text-white capitalize truncate">{c.name}</span>
                                        <span className="text-text-secondary">
                                            {c.units} units · ${c.revenue.toLocaleString()}
                                        </span>
                                    </div>
                                    <div className="w-full bg-border-primary rounded-full h-2 flex">
                                        <div
                                            className="h-2 rounded-full transition-all"
                                            style={{
                                                width: `${(c.units / catTotalUnits) * 100}%`,
                                                backgroundColor: PALETTE[i % PALETTE.length],
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                            <div className="mt-5 flex flex-wrap gap-2">
                                {data.categoryShare.map((c, i) => (
                                    <span
                                        key={c.name}
                                        className="text-xs bg-bg-primary rounded-full px-2 py-1 text-text-secondary flex items-center gap-1"
                                    >
                                        <span
                                            className="w-2 h-2 rounded-full"
                                            style={{ backgroundColor: PALETTE[i % PALETTE.length] }}
                                        />
                                        {c.name} {Math.round((c.revenue / catTotalRevenue) * 100)}%
                                    </span>
                                ))}
                            </div>
                        </>
                    )}
                </section>

                {/* Stock health */}
                <section className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                        <LayoutGrid className="w-4 h-4 text-accent" />
                        Stock Health
                    </h2>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                        <div className="text-center p-6 rounded-lg bg-bg-primary/50">
                            <Package className="w-8 h-8 text-green-400 mx-auto mb-2" />
                            <p className="text-3xl font-bold text-white">{s?.inStock || 0}</p>
                            <p className="text-text-secondary text-sm mt-1">In stock</p>
                        </div>
                        <div className="text-center p-6 rounded-lg bg-bg-primary/50">
                            <PackageX className="w-8 h-8 text-red-400 mx-auto mb-2" />
                            <p className="text-3xl font-bold text-white">{s?.outOfStock || 0}</p>
                            <p className="text-text-secondary text-sm mt-1">Out of stock</p>
                        </div>
                    </div>
                    {(s?.outOfStock || 0) > 0 && (
                        <div className="flex items-center gap-2 px-3 py-2 bg-yellow-900/20 border border-yellow-800/40 rounded-lg text-yellow-400 text-xs">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            {s?.outOfStock || 0} product{s?.outOfStock === 1 ? '' : 's'} currently out of stock.
                        </div>
                    )}
                </section>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* Top by revenue */}
                <section className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-accent" />
                        Top by Revenue
                    </h2>
                    <RankList rows={data?.topByRevenue || []} />
                </section>

                {/* Top by units */}
                <section className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                        <ShoppingCart className="w-4 h-4 text-accent" />
                        Top by Units Sold
                    </h2>
                    <RankList rows={data?.topByUnits || []} />
                </section>
            </div>

            {/* Best selling products list */}
            <section className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                <h2 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-accent" />
                    Best Sellers
                </h2>
                {!data?.bestSellingProducts?.length ? (
                    <p className="text-gray-500 text-sm text-center py-6">
                        No sales recorded yet.
                    </p>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {data.bestSellingProducts.map((p, i) => {
                            const h = Math.max(8, Math.round((p.units / Math.max(1, data.bestSellingProducts[0].units)) * 100));
                            return (
                                <div
                                    key={`${p.name}-${i}`}
                                    className="bg-bg-primary border border-border-primary rounded-lg p-4"
                                >
                                    <div className="flex justify-between items-center mb-2">
                                        <span className="text-sm text-white truncate">{p.name}</span>
                                        <span className="text-xs text-accent font-semibold shrink-0">
                                            {p.units} units
                                        </span>
                                    </div>
                                    <div className="w-full bg-border-primary rounded-full h-2">
                                        <div className="bg-accent h-2 rounded-full" style={{ width: `${h}%` }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>
        </div>
    );
}

function Kpi({
    icon: Icon,
    label,
    value,
    sub,
}: {
    icon: any;
    label: string;
    value: string | number;
    sub?: string;
}) {
    return (
        <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 hover:border-accent/30 transition-all">
            <div className="flex justify-between items-start mb-4">
                <div className="p-2.5 bg-accent/10 rounded-lg">
                    <Icon className="w-5 h-5 text-accent" />
                </div>
            </div>
            <p className="text-3xl font-bold text-white mb-1">{value}</p>
            <p className="text-text-secondary text-sm">{label}</p>
            {sub && <p className="text-xs text-accent mt-1">{sub}</p>}
        </div>
    );
}

function RankList({ rows }: { rows: ProductRow[] }) {
    const maxRev = Math.max(1, ...rows.map((r) => r.revenue));
    if (rows.length === 0) {
        return <p className="text-gray-500 text-sm text-center py-6">No products yet.</p>;
    }
    return (
        <div className="space-y-3">
            {rows.map((r, i) => {
                const color = i === 0 ? 'bg-amber-400' : i === 1 ? 'bg-slate-300' : i === 2 ? 'bg-amber-700' : 'bg-accent/40';
                return (
                    <div key={r.name} className="flex items-center gap-3">
                        <span className={`w-6 h-6 rounded-md ${color} text-black flex items-center justify-center text-xs font-bold shrink-0`}>
                            {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                            <div className="flex justify-between text-sm mb-1">
                                <span className="text-white truncate">{r.name}</span>
                                <span className="text-text-secondary shrink-0 ml-2">
                                    ${r.revenue.toLocaleString()}
                                </span>
                            </div>
                            <div className="w-full bg-border-primary rounded-full h-2">
                                <div
                                    className="bg-accent h-2 rounded-full transition-all"
                                    style={{ width: `${(r.revenue / maxRev) * 100}%` }}
                                />
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}