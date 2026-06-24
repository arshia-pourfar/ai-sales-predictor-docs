'use client';
import { useEffect, useState } from 'react';
import {
    MousePointerClick,
    ScrollText,
    Clock,
    DollarSign,
    Monitor,
    Smartphone,
    TrendingUp,
    BarChart3,
    PieChart,
} from 'lucide-react';

export default function AnalyticsPage() {
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        fetch('/api/dashboard/analytics')
            .then((res) => res.json())
            .then((d) => {
                setData(d);
                setLoading(false);
            })
            .catch(() => {
                setError('Failed to load analytics');
                setLoading(false);
            });
    }, []);

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <div className="relative">
                    <div className="w-12 h-12 border-4 border-accent/30 rounded-full" />
                    <div className="absolute top-0 w-12 h-12 border-4 border-transparent border-t-accent rounded-full animate-spin" />
                </div>
                <p className="text-text-secondary text-sm">Crunching numbers...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <p className="text-red-400">{error}</p>
            </div>
        );
    }

    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-white">Analytics</h1>
                <p className="text-text-secondary mt-1">
                    Deep insights into user behavior patterns.
                </p>
            </div>

            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <MetricCard
                    icon={MousePointerClick}
                    label="Avg Clicks / Session"
                    value={data?.avgClicks || 0}
                />
                <MetricCard
                    icon={ScrollText}
                    label="Avg Scroll Depth"
                    value={`${data?.avgScroll || 0}%`}
                />
                <MetricCard
                    icon={Clock}
                    label="Avg Session Duration"
                    value={`${data?.avgDuration || 0}s`}
                />
                <MetricCard
                    icon={DollarSign}
                    label="Conversion Rate"
                    value={`${data?.conversionRate || 0}%`}
                />
            </div>

            {/* Distributions */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                <div className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <PieChart className="w-4 h-4 text-accent" />
                        Purchase Intent Distribution
                    </h2>
                    <div className="space-y-4">
                        {data?.intentDistribution?.map((item: any) => (
                            <div key={item.intent}>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-white capitalize">
                                        {item.intent?.replace(/_/g, ' ')}
                                    </span>
                                    <span className="text-text-secondary">{item.count}</span>
                                </div>
                                <div className="w-full bg-border-primary rounded-full h-2">
                                    <div
                                        className="bg-accent h-2 rounded-full transition-all"
                                        style={{ width: `${item.percentage}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                        {!data?.intentDistribution?.length && (
                            <p className="text-gray-500 text-sm text-center py-4">
                                No data available yet
                            </p>
                        )}
                    </div>
                </div>

                <div className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <MousePointerClick className="w-4 h-4 text-accent" />
                        Mouse Pattern Analysis
                    </h2>
                    <div className="space-y-4">
                        {data?.mousePatterns?.map((item: any) => (
                            <div key={item.pattern}>
                                <div className="flex justify-between text-sm mb-1">
                                    <span className="text-white capitalize">
                                        {item.pattern?.replace(/_/g, ' ')}
                                    </span>
                                    <span className="text-text-secondary">{item.count}</span>
                                </div>
                                <div className="w-full bg-border-primary rounded-full h-2">
                                    <div
                                        className="bg-blue-500 h-2 rounded-full transition-all"
                                        style={{ width: `${item.percentage}%` }}
                                    />
                                </div>
                            </div>
                        ))}
                        {!data?.mousePatterns?.length && (
                            <p className="text-gray-500 text-sm text-center py-4">
                                No data available yet
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* Device Distribution */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                <h2 className="text-lg font-semibold text-white mb-6 flex items-center gap-2">
                    <Monitor className="w-4 h-4 text-accent" />
                    Device Distribution
                </h2>
                <div className="grid grid-cols-2 gap-8">
                    <div className="text-center p-6 rounded-lg bg-bg-primary/50 hover:bg-bg-primary transition-colors">
                        <Monitor className="w-10 h-10 text-accent mx-auto mb-3" />
                        <p className="text-3xl font-bold text-white">
                            {data?.desktopPercent || 50}%
                        </p>
                        <p className="text-text-secondary text-sm mt-1">Desktop</p>
                    </div>
                    <div className="text-center p-6 rounded-lg bg-bg-primary/50 hover:bg-bg-primary transition-colors">
                        <Smartphone className="w-10 h-10 text-accent mx-auto mb-3" />
                        <p className="text-3xl font-bold text-white">
                            {data?.mobilePercent || 50}%
                        </p>
                        <p className="text-text-secondary text-sm mt-1">Mobile</p>
                    </div>
                </div>
            </div>
        </div>
    );
}

function MetricCard({
    icon: Icon,
    label,
    value,
}: {
    icon: any;
    label: string;
    value: string | number;
}) {
    return (
        <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 text-center hover:border-accent/30 transition-all group">
            <div className="p-3 bg-accent/10 rounded-full inline-block mb-3 group-hover:bg-accent/20 transition-colors">
                <Icon className="w-6 h-6 text-accent" />
            </div>
            <p className="text-3xl font-bold text-white mb-1">{value}</p>
            <p className="text-text-secondary text-sm">{label}</p>
        </div>
    );
}