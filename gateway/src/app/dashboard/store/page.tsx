'use client';
import { useEffect, useState } from 'react';
import {
    RefreshCw,
    Store,
    Package,
    TrendingUp,
    DollarSign,
    ShoppingCart,
    Trophy,
    PackageX,
    Image as ImageIcon,
    ChevronDown,
    DatabaseZap,
    CheckCircle2,
    XCircle,
    X,
    Users,
    MapPin,
    Sparkles,
    Eye,
    Clock,
    Truck,
    PackageCheck,
    Ban,
    FileClock,
} from 'lucide-react';

interface Product {
    id: string;
    storeId: string;
    externalId: string;
    name: string;
    price: number;
    category: string;
    image?: string | null;
    stock: boolean;
    soldCount: number;
    revenue: number;
}

interface StoreItem {
    id: string;
    storeId: string;
    databaseName: string;
    databaseType: string;
    lastSyncStatus: string;
    lastSyncAt?: string | null;
    isActive: boolean;
}

interface OrderStatusEntry {
    status: string;
    count: number;
    revenue: number;
}

interface RecentOrder {
    orderId: string;
    customerId: string | null;
    amount: number;
    status: string;
    orderDate: string | null;
    storeId: string;
}

interface StoreData {
    stores: StoreItem[];
    products: Product[];
    orderStatus: OrderStatusEntry[];
    recentOrders: RecentOrder[];
    stats: {
        storeId: string | null;
        productCount: number;
        totalSold: number;
        totalRevenue: number;
        orderCount: number;
        orderRevenue: number;
    };
}

export default function StoreProductsPage() {
    const [data, setData] = useState<StoreData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedStore, setSelectedStore] = useState<string>('');
    const [showAll, setShowAll] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [syncMsg, setSyncMsg] = useState<string | null>(null);
    const [syncError, setSyncError] = useState<string | null>(null);
    const [insights, setInsights] = useState<ProductInsights | null>(null);
    const [insightsLoading, setInsightsLoading] = useState(false);
    const [insightsProduct, setInsightsProduct] = useState<Product | null>(null);
    const [insightsError, setInsightsError] = useState('');

    const fetchStore = async (storeId: string) => {
        setLoading(true);
        try {
            const res = await fetch(
                `/api/dashboard/store${storeId ? `?storeId=${storeId}` : ''}`
            );
            const json = await res.json();
            if (json.error) setError(json.error);
            else {
                setData(json);
                setError('');
            }
        } catch (e) {
            setError('Failed to load store products');
        }
        setLoading(false);
    };

    useEffect(() => {
        fetchStore(selectedStore);
    }, [selectedStore]);

    const handleStoreChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const value = e.target.value;
        setSelectedStore(value);
        setShowAll(false);
        setSyncMsg(null);
        setSyncError(null);
    };

    const handleSyncNow = async () => {
        if (syncing) return;
        setSyncing(true);
        setSyncMsg(null);
        setSyncError(null);
        try {
            const res = await fetch('/api/dashboard/store/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ storeId: selectedStore || null }),
            });
            const json = await res.json();
            if (!res.ok || json.error) {
                setSyncError(json.error || 'Sync failed');
            } else {
                const rows = json.results || [];
                const ok = rows.filter((r: any) => r.ok).length;
                const total = rows.reduce((a: number, r: any) => a + (r.result?.count || 0), 0);
                setSyncMsg(
                    rows.length === 1
                        ? `Synced ${total} records`
                        : `Synced ${rows.length} store${rows.length === 1 ? '' : 's'} (${ok} ok, ${total} records)`
                );
                await fetchStore(selectedStore);
            }
        } catch (e) {
            setSyncError('Failed to trigger sync');
        }
        setSyncing(false);
    };

    const openInsights = async (p: Product) => {
        setInsightsProduct(p);
        setInsights(null);
        setInsightsError('');
        setInsightsLoading(true);
        try {
            const res = await fetch(
                `/api/dashboard/store/product-insights?storeId=${encodeURIComponent(p.storeId)}&productId=${encodeURIComponent(p.externalId)}`
            );
            const json = await res.json();
            if (!res.ok || json.error) {
                setInsightsError(json.error || 'Failed to load insights');
            } else {
                setInsights(json);
            }
        } catch (e) {
            setInsightsError('Failed to load insights');
        }
        setInsightsLoading(false);
    };

    const closeInsights = () => {
        setInsightsProduct(null);
        setInsights(null);
        setInsightsError('');
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <div className="relative">
                    <div className="w-12 h-12 border-4 border-accent/30 rounded-full" />
                    <div className="absolute top-0 w-12 h-12 border-4 border-transparent border-t-accent rounded-full animate-spin" />
                </div>
                <p className="text-text-secondary text-sm">Loading store products...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <div className="p-4 bg-red-900/20 rounded-full">
                    <PackageX className="w-8 h-8 text-red-400" />
                </div>
                <p className="text-red-400 font-medium">{error}</p>
                <button
                    onClick={() => fetchStore(selectedStore)}
                    className="text-sm text-accent hover:underline"
                >
                    Try again
                </button>
            </div>
        );
    }

    const products = data?.products || [];
    const stats = data?.stats;
    const totalOrders = (data?.orderStatus || []).reduce((a, s) => a + s.count, 0);
    // Products are already ordered by soldCount desc from the API.
    const topProducts = showAll ? products : products.slice(0, 8);
    const maxSold = Math.max(1, ...products.map((p) => p.soldCount));

    return (
        <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                        <Store className="w-7 h-7 text-accent" />
                        Store Products
                    </h1>
                    <p className="text-text-secondary mt-1">
                        Products synced from connected stores, ranked by units sold.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2 text-sm text-text-secondary">
                        Store
                        <div className="relative">
                            <select
                                value={selectedStore}
                                onChange={handleStoreChange}
                                className="bg-bg-primary border border-border-primary rounded-lg px-4 py-2 pr-8 text-white text-sm focus:outline-none focus:border-accent appearance-none"
                            >
                                <option value="">All stores</option>
                                {(data?.stores || []).map((s) => (
                                    <option key={s.id} value={s.storeId}>
                                        {s.storeId} ({s.databaseName})
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-text-secondary absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </label>
                    <button
                        onClick={() => fetchStore(selectedStore)}
                        className="flex items-center gap-2 text-sm text-accent hover:text-white transition-colors"
                    >
                        <RefreshCw className="w-3 h-3" /> Refresh
                    </button>
                    <button
                        onClick={handleSyncNow}
                        disabled={syncing}
                        className={`flex items-center gap-2 text-sm font-medium rounded-lg px-4 py-2 transition-all ${syncing
                                ? 'bg-accent/20 text-accent cursor-wait'
                                : 'bg-accent text-white hover:bg-accent/90'
                            }`}
                    >
                        <DatabaseZap className={`w-4 h-4 ${syncing ? 'animate-pulse' : ''}`} />
                        {syncing ? 'Syncing...' : 'Sync Now'}
                    </button>
                </div>
            </div>

            {syncMsg && (
                <div className="flex items-center gap-2 mb-6 px-4 py-3 bg-green-900/20 border border-green-800/40 rounded-lg text-green-400 text-sm">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {syncMsg}
                </div>
            )}
            {syncError && (
                <div className="flex items-center gap-2 mb-6 px-4 py-3 bg-red-900/20 border border-red-800/40 rounded-lg text-red-400 text-sm">
                    <XCircle className="w-4 h-4 shrink-0" />
                    {syncError}
                </div>
            )}

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard icon={Package} label="Products" value={stats?.productCount || 0} />
                <StatCard icon={ShoppingCart} label="Units Sold" value={stats?.totalSold || 0} />
                <StatCard icon={DollarSign} label="Product Revenue" value={stats?.totalRevenue || 0} prefix="$" />
                <StatCard icon={TrendingUp} label="Orders Logged" value={stats?.orderCount || 0} />
            </div>

            {/* Order status at-a-glance */}
            <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                    <PackageCheck className="w-5 h-5 text-accent" />
                    <h2 className="text-lg font-semibold text-white">Order Status</h2>
                    <span className="text-xs text-text-secondary font-normal">
                        live breakdown of your pipeline
                    </span>
                </div>
                {!data?.orderStatus || data.orderStatus.length === 0 ? (
                    <div className="bg-bg-secondary border border-border-primary rounded-xl p-10 text-center">
                        <p className="text-gray-500 text-sm">
                            No orders synced yet. Run <span className="text-accent">Sync Now</span> to see your
                            order pipeline.
                        </p>
                    </div>
                ) : (
                    <div className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                            {data.orderStatus.map((os) => {
                                const meta = statusMeta(os.status);
                                return (
                                    <div
                                        key={os.status}
                                        className="bg-bg-primary border border-border-primary rounded-xl p-4"
                                    >
                                        <div
                                            className={`w-10 h-10 rounded-lg flex items-center justify-center mb-3 ${meta.color}`}
                                        >
                                            <meta.icon className="w-5 h-5" />
                                        </div>
                                        <p className="text-2xl font-bold text-white">{os.count}</p>
                                        <p className="text-xs text-text-secondary mt-0.5">
                                            {statusLabel(os.status)}
                                        </p>
                                        <p className="text-accent text-xs font-semibold mt-1">
                                            ${os.revenue.toLocaleString()}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="mt-6">
                            <div className="h-2.5 w-full bg-border-primary rounded-full overflow-hidden flex">
                                {data.orderStatus.map((s) => (
                                    <div
                                        key={s.status}
                                        className={statusBarClass(s.status)}
                                        style={{
                                            width: `${Math.max(1, (s.count / Math.max(1, totalOrders)) * 100)}%`,
                                        }}
                                        title={`${statusLabel(s.status)}: ${s.count}`}
                                    />
                                ))}
                            </div>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-text-secondary">
                                {data.orderStatus.map((s) => (
                                    <span key={s.status}>
                                        <span className={`inline-block w-2 h-2 rounded-full mr-1 ${statusDot(s.status)}`} />
                                        {statusLabel(s.status)} · {Math.round((s.count / Math.max(1, totalOrders)) * 100)}%
                                    </span>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Recent orders */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl overflow-hidden mb-8">
                <div className="flex items-center justify-between p-6 border-b border-border-primary">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <FileClock className="w-4 h-4 text-accent" />
                        Recent Orders
                        <span className="text-xs text-text-secondary font-normal">
                            ({data?.recentOrders?.length || 0})
                        </span>
                    </h2>
                </div>
                {!data?.recentOrders || data.recentOrders.length === 0 ? (
                    <div className="p-10 text-center">
                        <p className="text-gray-500 text-sm">No order events yet.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border-primary bg-bg-primary/50 text-text-secondary">
                                    <th className="text-left px-6 py-3 font-medium">Order</th>
                                    <th className="text-left px-6 py-3 font-medium">Store</th>
                                    <th className="text-left px-6 py-3 font-medium">Date</th>
                                    <th className="text-left px-6 py-3 font-medium">Status</th>
                                    <th className="text-left px-6 py-3 font-medium">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {data.recentOrders.map((r) => (
                                    <tr
                                        key={`${r.storeId}:${r.orderId}`}
                                        className="border-b border-border-primary last:border-0 hover:bg-bg-primary/50 transition-colors"
                                    >
                                        <td className="px-6 py-3">
                                            <p className="text-white font-mono text-xs">{r.orderId}</p>
                                        </td>
                                        <td className="px-6 py-3 text-text-secondary text-xs">
                                            {r.storeId}
                                        </td>
                                        <td className="px-6 py-3 text-text-secondary">
                                            {r.orderDate
                                                ? new Date(r.orderDate).toLocaleDateString()
                                                : '—'}
                                        </td>
                                        <td className="px-6 py-3">
                                            <span
                                                className={`text-xs px-2 py-1 rounded-full font-medium ${statusBadgeClass(r.status)}`}
                                            >
                                                {statusLabel(r.status)}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-accent font-semibold">
                                            ${r.amount.toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Best sellers */}
            <div className="mb-8">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-accent" />
                        Best Sellers
                    </h2>
                    <button
                        onClick={() => setShowAll((v) => !v)}
                        className="text-xs text-accent hover:underline"
                    >
                        {showAll ? 'Show top 8' : `Show all (${products.length})`}
                    </button>
                </div>

                {topProducts.length === 0 ? (
                    <div className="bg-bg-secondary border border-border-primary rounded-xl p-10 text-center">
                        <div className="p-3 bg-bg-primary rounded-full inline-block mb-3">
                            <PackageX className="w-5 h-5 text-gray-500" />
                        </div>
                        <p className="text-gray-500 text-sm">
                            No products yet. Connect a store and run a sync to see best sellers.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {topProducts.map((p, i) => (
                            <div
                                key={p.id}
                                className="bg-bg-secondary border border-border-primary rounded-xl p-4 flex items-center gap-4 hover:border-accent/20 transition-all"
                            >
                                <div className="w-12 h-12 shrink-0 rounded-lg bg-bg-primary border border-border-primary flex items-center justify-center overflow-hidden">
                                    {p.image ? (
                                        <ImageIcon className="w-5 h-5 text-gray-500" />
                                    ) : (
                                        <Package className="w-5 h-5 text-accent" />
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs rounded-full bg-accent/10 text-accent px-2 py-0.5 font-semibold">
                                            #{i + 1}
                                        </span>
                                        <h3 className="text-sm font-medium text-white truncate">
                                            {p.name}
                                        </h3>
                                    </div>
                                    <p className="text-text-secondary text-xs mt-0.5 truncate">
                                        {p.category} · {p.storeId}
                                    </p>
                                    <div className="flex items-center gap-2 mt-2">
                                        <div className="flex-1 bg-border-primary rounded-full h-2">
                                            <div
                                                className="bg-accent h-2 rounded-full transition-all"
                                                style={{
                                                    width: `${Math.round((p.soldCount / maxSold) * 100)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-white font-bold">{p.soldCount}</p>
                                    <p className="text-text-secondary text-xs">sold</p>
                                    <p className="text-accent text-sm font-semibold mt-1">
                                        ${p.revenue?.toLocaleString()}
                                    </p>
                                    <button
                                        onClick={() => openInsights(p)}
                                        className="mt-2 flex items-center gap-1 text-xs text-accent hover:text-white transition-colors"
                                    >
                                        <Eye className="w-3 h-3" /> Details
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* All products table */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl overflow-hidden">
                <div className="flex items-center justify-between p-6 border-b border-border-primary">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Package className="w-4 h-4 text-accent" />
                        All Products
                        <span className="text-xs text-text-secondary font-normal">
                            ({products.length})
                        </span>
                    </h2>
                </div>
                {products.length === 0 ? (
                    <div className="p-10 text-center">
                        <p className="text-gray-500 text-sm">No products found.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border-primary bg-bg-primary/50 text-text-secondary">
                                    <th className="text-left px-6 py-3 font-medium">Name</th>
                                    <th className="text-left px-6 py-3 font-medium">Category</th>
                                    <th className="text-left px-6 py-3 font-medium">Price</th>
                                    <th className="text-left px-6 py-3 font-medium">In Stock</th>
                                    <th className="text-left px-6 py-3 font-medium">Sold</th>
                                    <th className="text-left px-6 py-3 font-medium">Revenue</th>
                                    <th className="text-left px-6 py-3 font-medium">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {products.map((p) => (
                                    <tr
                                        key={p.id}
                                        className="border-b border-border-primary last:border-0 hover:bg-bg-primary/50 transition-colors"
                                    >
                                        <td className="px-6 py-3">
                                            <p className="text-white">{p.name}</p>
                                            <p className="text-text-secondary text-xs font-mono">
                                                {p.externalId}
                                            </p>
                                        </td>
                                        <td className="px-6 py-3 text-text-secondary capitalize">
                                            {p.category}
                                        </td>
                                        <td className="px-6 py-3 text-white">
                                            ${p.price?.toLocaleString()}
                                        </td>
                                        <td className="px-6 py-3">
                                            <span
                                                className={`text-xs px-2 py-1 rounded-full font-medium ${p.stock
                                                        ? 'bg-green-900/30 text-green-400'
                                                        : 'bg-red-900/30 text-red-400'
                                                    }`}
                                            >
                                                {p.stock ? 'In stock' : 'Out'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-3 text-white">{p.soldCount} units</td>
                                        <td className="px-6 py-3 text-accent font-semibold">
                                            ${p.revenue?.toLocaleString()}
                                        </td>
                                        <td className="px-6 py-3">
                                            <button
                                                onClick={() => openInsights(p)}
                                                className="flex items-center gap-1 text-xs text-accent hover:text-white transition-colors"
                                            >
                                                <Eye className="w-3 h-3" /> Details
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {insightsProduct && (
                <InsightsModal
                    insights={insights}
                    loading={insightsLoading}
                    error={insightsError}
                    product={insightsProduct}
                    onClose={closeInsights}
                />
            )}
        </div>
    );
}

interface InsightsBuyer {
    externalCustomerId: string;
    name: string;
    email: string;
    city: string;
    quantity: number;
    revenue: number;
    orders: number;
}

interface InsightsRegion {
    name: string;
    customers: number;
    units: number;
    revenue: number;
}

interface InsightsSignal {
    label: string;
    detail: string;
    tone: 'strong' | 'medium' | 'low';
}

interface ProductInsights {
    product: {
        storeId: string;
        externalId: string;
        name: string;
        price: number;
        category: string;
        soldCount: number;
        revenue: number;
    };
    buyers: InsightsBuyer[];
    regions: InsightsRegion[];
    stats: {
        totalUnits: number;
        totalOrders: number;
        storeOrderCount: number;
        orderSharePct: number;
    };
    ai: {
        model: string;
        notes: string[];
        signals: InsightsSignal[];
    };
}

function InsightsModal({
    insights,
    loading,
    error,
    product,
    onClose,
}: {
    insights: ProductInsights | null;
    loading: boolean;
    error: string;
    product: Product | null;
    onClose: () => void;
}) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="bg-bg-secondary border border-border-primary rounded-xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl">
                <div className="flex items-center justify-between px-6 py-4 border-b border-border-primary">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-accent" />
                        Product Details
                    </h2>
                    <button
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-bg-primary text-text-secondary hover:text-white transition-colors"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
                <div className="p-6 overflow-y-auto">
                    {loading ? (
                        <div className="flex flex-col items-center justify-center py-16 gap-3">
                            <div className="w-10 h-10 border-4 border-accent/30 rounded-full border-t-accent animate-spin" />
                            <p className="text-text-secondary text-sm">Loading insights...</p>
                        </div>
                    ) : error ? (
                        <div className="py-16 text-center text-red-400 text-sm">{error}</div>
                    ) : insights ? (
                        <>
                            <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-6 border-b border-border-primary">
                                <div>
                                    <h3 className="text-xl font-bold text-white">{insights.product.name}</h3>
                                    <p className="text-text-secondary text-sm mt-1 capitalize">
                                        {insights.product.category} · {insights.product.storeId}
                                    </p>
                                </div>
                                <div className="flex items-center gap-8">
                                    <div className="text-right">
                                        <p className="text-text-secondary text-xs">Sold</p>
                                        <p className="text-white font-bold">{insights.product.soldCount}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-text-secondary text-xs">Revenue</p>
                                        <p className="text-accent font-bold">
                                            ${insights.product.revenue?.toLocaleString()}
                                        </p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-text-secondary text-xs">Order share</p>
                                        <p className="text-white font-bold">{insights.stats.orderSharePct}%</p>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <section>
                                    <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                                        <Users className="w-4 h-4 text-accent" />
                                        Buyers ({insights.buyers.length})
                                    </h4>
                                    <div className="space-y-2">
                                        {insights.buyers.length === 0 && (
                                            <p className="text-text-secondary text-sm">
                                                No buyers recorded for this product yet.
                                            </p>
                                        )}
                                        {insights.buyers.slice(0, 10).map((b) => (
                                            <div
                                                key={b.externalCustomerId || b.name}
                                                className="flex items-center justify-between bg-bg-primary border border-border-primary rounded-lg px-3 py-2"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-sm text-white truncate">{b.name}</p>
                                                    <p className="text-text-secondary text-xs">
                                                        {b.city} · {b.orders} order{b.orders === 1 ? '' : 's'}
                                                    </p>
                                                </div>
                                                <div className="text-right shrink-0">
                                                    <p className="text-white font-semibold text-sm">
                                                        {b.quantity} units
                                                    </p>
                                                    <p className="text-accent text-xs">
                                                        ${b.revenue.toLocaleString()}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>

                                <section>
                                    <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                                        <MapPin className="w-4 h-4 text-accent" />
                                        Regions
                                    </h4>
                                    <div className="space-y-2">
                                        {insights.regions.length === 0 && (
                                            <p className="text-text-secondary text-sm">
                                                No region data available.
                                            </p>
                                        )}
                                        {insights.regions.map((r) => (
                                            <div
                                                key={r.name}
                                                className="bg-bg-primary border border-border-primary rounded-lg px-3 py-2 flex items-center justify-between"
                                            >
                                                <div>
                                                    <p className="text-sm text-white">{r.name}</p>
                                                    <p className="text-text-secondary text-xs">
                                                        {r.customers} customer{r.customers === 1 ? '' : 's'} ·{' '}
                                                        {r.units} units
                                                    </p>
                                                </div>
                                                <p className="text-accent text-sm font-semibold">
                                                    ${r.revenue.toLocaleString()}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>

                            <section className="mt-6">
                                <h4 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                                    <Sparkles className="w-4 h-4 text-accent" />
                                    AI Signals{' '}
                                    <span className="text-xs text-text-secondary font-normal">
                                        ({insights.ai.model})
                                    </span>
                                </h4>
                                <div className="space-y-2">
                                    {insights.ai.signals.map((s, i) => (
                                        <div
                                            key={i}
                                            className="bg-bg-primary border border-border-primary rounded-lg px-4 py-3"
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <p className="text-sm font-medium text-white">{s.label}</p>
                                                <span
                                                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                                        s.tone === 'strong'
                                                            ? 'bg-accent/15 text-accent'
                                                            : s.tone === 'medium'
                                                            ? 'bg-yellow-900/30 text-yellow-400'
                                                            : 'bg-gray-800 text-gray-400'
                                                    }`}
                                                >
                                                    {s.tone}
                                                </span>
                                            </div>
                                            <p className="text-text-secondary text-xs">{s.detail}</p>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
}

function StatCard({
    icon: Icon,
    label,
    value,
    prefix,
}: {
    icon: any;
    label: string;
    value: number | string;
    prefix?: string;
}) {
    return (
        <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 hover:border-accent/30 transition-all group">
            <div className="flex justify-between items-start mb-4">
                <div className="p-2.5 bg-accent/10 rounded-lg group-hover:bg-accent/20 transition-colors">
                    <Icon className="w-5 h-5 text-accent" />
                </div>
            </div>
            <p className="text-3xl font-bold text-white mb-1">
                {prefix || ''}
                {typeof value === 'number' ? value.toLocaleString() : value}
            </p>
            <p className="text-text-secondary text-sm">{label}</p>
        </div>
    );
}

function statusMeta(status: string): { icon: any; color: string } {
    switch (status) {
        case 'PENDING':
            return { icon: Clock, color: 'bg-yellow-900/30 text-yellow-400' };
        case 'PROCESSING':
            return { icon: FileClock, color: 'bg-blue-900/30 text-blue-400' };
        case 'SHIPPED':
            return { icon: Truck, color: 'bg-cyan-900/30 text-cyan-400' };
        case 'DELIVERED':
            return { icon: PackageCheck, color: 'bg-green-900/30 text-green-400' };
        case 'CANCELLED':
            return { icon: Ban, color: 'bg-red-900/30 text-red-400' };
        default:
            return { icon: Package, color: 'bg-gray-800 text-gray-400' };
    }
}

function statusLabel(status: string): string {
    const map: Record<string, string> = {
        PENDING: 'Pending',
        PROCESSING: 'Processing',
        SHIPPED: 'Shipped',
        DELIVERED: 'Delivered',
        CANCELLED: 'Cancelled',
    };
    return map[status] || status.toLowerCase().replace(/_/g, ' ');
}

function statusBarClass(status: string): string {
    const map: Record<string, string> = {
        PENDING: 'bg-yellow-400',
        PROCESSING: 'bg-blue-400',
        SHIPPED: 'bg-cyan-400',
        DELIVERED: 'bg-green-400',
        CANCELLED: 'bg-red-400',
    };
    return map[status] || 'bg-gray-500';
}

function statusDot(status: string): string {
    const map: Record<string, string> = {
        PENDING: 'bg-yellow-400',
        PROCESSING: 'bg-blue-400',
        SHIPPED: 'bg-cyan-400',
        DELIVERED: 'bg-green-400',
        CANCELLED: 'bg-red-400',
    };
    return map[status] || 'bg-gray-500';
}

function statusBadgeClass(status: string): string {
    const map: Record<string, string> = {
        PENDING: 'bg-yellow-900/30 text-yellow-400',
        PROCESSING: 'bg-blue-900/30 text-blue-400',
        SHIPPED: 'bg-cyan-900/30 text-cyan-400',
        DELIVERED: 'bg-green-900/30 text-green-400',
        CANCELLED: 'bg-red-900/30 text-red-400',
    };
    return map[status] || 'bg-gray-800 text-gray-400';
}