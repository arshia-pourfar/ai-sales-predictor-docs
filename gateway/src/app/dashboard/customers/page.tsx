'use client';
import { useEffect, useState, useMemo } from 'react';
import {
    Users,
    ShoppingCart,
    DollarSign,
    Package,
    Search,
    Crown,
    Sparkles,
    UserX,
    ChevronDown,
    RefreshCw,
    TrendingUp,
} from 'lucide-react';

interface Customer {
    storeId: string;
    externalCustomerId: string;
    email?: string | null;
    name: string;
    city?: string | null;
    purchaseCount: number;
    totalSpent: number;
    lastPurchaseAt?: string | null;
    unitsPurchased: number;
    topProducts: { name: string; quantity: number }[];
}

interface Region {
    name: string;
    customers: number;
    orders: number;
    revenue: number;
}

interface CustomerData {
    customers: Customer[];
    bestCustomers: Customer[];
    regions: Region[];
    stats: {
        storeId: string | null;
        customerCount: number;
        orderCount: number;
        unitsSold: number;
        totalRevenue: number;
    };
}

export default function CustomersPage() {
    const [data, setData] = useState<CustomerData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [selectedStore, setSelectedStore] = useState<string>('');
    const [search, setSearch] = useState('');
    const [stores, setStores] = useState<{ storeId: string; databaseName: string }[]>([]);

    const fetchData = async (storeId: string) => {
        setLoading(true);
        try {
            const res = await fetch(
                `/api/dashboard/customers${storeId ? `?storeId=${storeId}` : ''}`
            );
            const json = await res.json();
            if (json.error) setError(json.error);
            else {
                setData(json);
                setError('');
            }
        } catch (e) {
            setError('Failed to load customers');
        }
        setLoading(false);
    };

    useEffect(() => {
        fetch('/api/dashboard/store')
            .then((r) => r.json())
            .then((j) =>
                setStores((j.stores || []).map((s: any) => ({ storeId: s.storeId, databaseName: s.databaseName })))
            )
            .catch(() => {});
    }, []);

    useEffect(() => {
        fetchData(selectedStore);
    }, [selectedStore]);

    const filtered = useMemo(() => {
        if (!data) return [];
        const q = search.trim().toLowerCase();
        if (!q) return data.customers;
        return data.customers.filter(
            (c) =>
                c.name?.toLowerCase().includes(q) ||
                c.email?.toLowerCase().includes(q) ||
                c.city?.toLowerCase().includes(q)
        );
    }, [data, search]);

    if (loading && !data) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <div className="relative">
                    <div className="w-12 h-12 border-4 border-accent/30 rounded-full" />
                    <div className="absolute top-0 w-12 h-12 border-4 border-transparent border-t-accent rounded-full animate-spin" />
                </div>
                <p className="text-text-secondary text-sm">Loading customers...</p>
            </div>
        );
    }

    if (error && !data) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <p className="text-red-400 font-medium">{error}</p>
            </div>
        );
    }

    const stats = data?.stats;

    return (
        <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
                <div>
                    <h1 className="text-3xl font-bold text-white flex items-center gap-3">
                        <Users className="w-7 h-7 text-accent" />
                        Customers
                    </h1>
                    <p className="text-text-secondary mt-1">
                        Who is buying, from where, and what they buy most.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2 text-sm text-text-secondary">
                        Store
                        <div className="relative">
                            <select
                                value={selectedStore}
                                onChange={(e) => setSelectedStore(e.target.value)}
                                className="bg-bg-primary border border-border-primary rounded-lg px-4 py-2 pr-8 text-white text-sm focus:outline-none focus:border-accent appearance-none"
                            >
                                <option value="">All stores</option>
                                {stores.map((s) => (
                                    <option key={s.storeId} value={s.storeId}>
                                        {s.storeId} ({s.databaseName})
                                    </option>
                                ))}
                            </select>
                            <ChevronDown className="w-4 h-4 text-text-secondary absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                    </label>
                    <button
                        onClick={() => fetchData(selectedStore)}
                        className="flex items-center gap-2 text-sm text-accent hover:text-white transition-colors"
                    >
                        <RefreshCw className="w-3 h-3" /> Refresh
                    </button>
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <StatCard icon={Users} label="Customers" value={stats?.customerCount || 0} />
                <StatCard icon={ShoppingCart} label="Orders" value={stats?.orderCount || 0} />
                <StatCard icon={Package} label="Units Sold" value={stats?.unitsSold || 0} />
                <StatCard icon={DollarSign} label="Revenue" value={stats?.totalRevenue || 0} prefix="$" />
            </div>

            {/* AI insights placeholder */}
            <div className="mb-8 bg-bg-secondary border border-accent/20 rounded-xl p-6">
                <div className="flex items-center gap-3 mb-3">
                    <div className="p-2.5 bg-accent/10 rounded-lg">
                        <Sparkles className="w-5 h-5 text-accent" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold text-white">Customer AI Signals</h2>
                        <p className="text-text-secondary text-xs">
                            Ready for the ML engine — browsing style, discount affinity, likely next purchase.
                        </p>
                    </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Placeholder title="Browsing style" hint="e.g. discount-driven vs. explore-heavy" />
                    <Placeholder title="Purchase intent" hint="e.g. likely to buy product X next" />
                    <Placeholder title="Region patterns" hint="e.g. special order habits by city" />
                </div>
            </div>

            {/* Best customers */}
            <div className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                    <Crown className="w-5 h-5 text-accent" />
                    <h2 className="text-lg font-semibold text-white">Best Customers</h2>
                </div>
                {(data?.bestCustomers || []).length === 0 ? (
                    <EmptyState text="No customer data yet. Run a customer sync for a connected store." />
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {(data?.bestCustomers || []).map((c, i) => (
                            <div
                                key={`${c.storeId}:${c.externalCustomerId}`}
                                className="bg-bg-secondary border border-border-primary rounded-xl p-5 hover:border-accent/30 transition-all"
                            >
                                <div className="flex items-center gap-3 mb-3">
                                    <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center text-accent font-bold">
                                        #{i + 1}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-semibold text-white truncate">{c.name}</p>
                                        <p className="text-text-secondary text-xs truncate">
                                            {c.city || 'Unknown city'} · {c.storeId}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex justify-between text-sm mb-3">
                                    <span className="text-text-secondary">${c.totalSpent.toLocaleString()}</span>
                                    <span className="text-text-secondary">{c.purchaseCount} orders</span>
                                    <span className="text-text-secondary">{c.unitsPurchased} units</span>
                                </div>
                                {c.topProducts.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5">
                                        {c.topProducts.map((p) => (
                                            <span
                                                key={p.name}
                                                className="text-xs bg-bg-primary rounded-full px-2 py-0.5 text-accent"
                                            >
                                                {p.name} ×{p.quantity}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Regions */}
            <div className="mb-8 bg-bg-secondary border border-border-primary rounded-xl overflow-hidden">
                <div className="flex items-center gap-2 p-6 border-b border-border-primary">
                    <TrendingUp className="w-4 h-4 text-accent" />
                    <h2 className="text-lg font-semibold text-white">By Region</h2>
                </div>
                {(data?.regions || []).length === 0 ? (
                    <div className="p-10 text-center text-gray-500 text-sm">No region data.</div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border-primary bg-bg-primary/50 text-text-secondary">
                                    <th className="text-left px-6 py-3 font-medium">Region</th>
                                    <th className="text-left px-6 py-3 font-medium">Customers</th>
                                    <th className="text-left px-6 py-3 font-medium">Orders</th>
                                    <th className="text-left px-6 py-3 font-medium">Revenue</th>
                                </tr>
                            </thead>
                            <tbody>
                                {(data?.regions || []).map((r) => (
                                    <tr
                                        key={r.name}
                                        className="border-b border-border-primary last:border-0 hover:bg-bg-primary/50 transition-colors"
                                    >
                                        <td className="px-6 py-3 text-white">{r.name}</td>
                                        <td className="px-6 py-3 text-text-secondary">{r.customers}</td>
                                        <td className="px-6 py-3 text-text-secondary">{r.orders}</td>
                                        <td className="px-6 py-3 text-accent font-semibold">
                                            ${r.revenue.toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* All customers */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl overflow-hidden">
                <div className="flex items-center justify-between gap-3 p-6 border-b border-border-primary">
                    <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-accent" />
                        All Customers
                        <span className="text-xs text-text-secondary font-normal">
                            ({filtered.length})
                        </span>
                    </h2>
                    <div className="relative">
                        <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search name, email, city..."
                            className="bg-bg-primary border border-border-primary rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder:text-text-secondary focus:outline-none focus:border-accent"
                        />
                    </div>
                </div>
                {filtered.length === 0 ? (
                    <div className="p-10 text-center">
                        <UserX className="w-6 h-6 text-gray-500 mx-auto mb-3" />
                        <p className="text-gray-500 text-sm">No customers match.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-border-primary bg-bg-primary/50 text-text-secondary">
                                    <th className="text-left px-6 py-3 font-medium">Customer</th>
                                    <th className="text-left px-6 py-3 font-medium">Region</th>
                                    <th className="text-left px-6 py-3 font-medium">Orders</th>
                                    <th className="text-left px-6 py-3 font-medium">Units</th>
                                    <th className="text-left px-6 py-3 font-medium">Spent</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((c) => (
<tr
                                    key={`${c.storeId}:${c.externalCustomerId}`}
                                    className="border-b border-border-primary last:border-0 hover:bg-bg-primary/50 transition-colors"
                                    >
                                        <td className="px-6 py-3">
                                            <p className="text-white">{c.name}</p>
                                            <p className="text-text-secondary text-xs">{c.email}</p>
                                        </td>
                                        <td className="px-6 py-3 text-text-secondary">{c.city || '—'}</td>
                                        <td className="px-6 py-3 text-white">{c.purchaseCount}</td>
                                        <td className="px-6 py-3 text-white">{c.unitsPurchased}</td>
                                        <td className="px-6 py-3 text-accent font-semibold">
                                            ${c.totalSpent.toLocaleString()}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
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

function Placeholder({ title, hint }: { title: string; hint: string }) {
    return (
        <div className="bg-bg-primary border border-border-primary rounded-xl p-4">
            <p className="text-sm font-medium text-white mb-1">{title}</p>
            <p className="text-text-secondary text-xs">{hint}</p>
            <p className="text-accent/70 text-xs mt-3 flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> AI engine pending
            </p>
        </div>
    );
}

function EmptyState({ text }: { text: string }) {
    return (
        <div className="bg-bg-secondary border border-border-primary rounded-xl p-10 text-center">
            <Package className="w-5 h-5 text-gray-500 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">{text}</p>
        </div>
    );
}