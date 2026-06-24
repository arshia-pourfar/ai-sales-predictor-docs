'use client';
import { useEffect, useState } from 'react';
import {
  Activity,
  MousePointerClick,
  BrainCircuit,
  Users,
  TrendingUp,
  TrendingDown,
  Clock,
  ArrowUpRight,
  BarChart3,
} from 'lucide-react';

interface Stats {
  totalSessions: number;
  totalEvents: number;
  totalPredictions: number;
  activeUsers: number;
  recentSessions: { id: string; startTime: string; purchased: boolean }[];
  recentPredictions: {
    id: string;
    decisionStage?: string;
    intent?: string;
    purchaseProbability?: number;
    confidence?: number;
    modelUsed?: string;
  }[];
  avgClicks: number;
  avgHovers: number;
  avgScroll: number;
  avgDuration: number;
}

export default function DashboardOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/dashboard/stats')
      .then((res) => res.json())
      .then((data) => {
        if (data.error) setError(data.error);
        else setStats(data);
        setLoading(false);
      })
      .catch(() => {
        setError('Failed to load statistics');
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
        <p className="text-text-secondary text-sm">Loading dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <div className="p-4 bg-red-900/20 rounded-full">
          <TrendingDown className="w-8 h-8 text-red-400" />
        </div>
        <p className="text-red-400 font-medium">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="text-sm text-accent hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard Overview</h1>
          <p className="text-text-secondary mt-1">
            Real-time insights into your AI-powered analytics.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-text-secondary">
          <Clock className="w-3 h-3" />
          <span>Updated just now</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          icon={Activity}
          label="Total Sessions"
          value={stats?.totalSessions || 0}
          change="+12%"
          positive
        />
        <StatCard
          icon={MousePointerClick}
          label="Total Events"
          value={stats?.totalEvents || 0}
          change="+45%"
          positive
        />
        <StatCard
          icon={BrainCircuit}
          label="Predictions"
          value={stats?.totalPredictions || 0}
          change="+28%"
          positive
        />
        <StatCard
          icon={Users}
          label="Active Users"
          value={stats?.activeUsers || 0}
          change="+5"
          positive
        />
      </div>

      {/* Recent Sessions & Predictions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 hover:border-accent/20 transition-all">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-accent" />
              Recent Sessions
            </h2>
            <a
              href="/dashboard/sessions"
              className="text-xs text-accent hover:underline flex items-center gap-1"
            >
              View all <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>
          <div className="space-y-3">
            {stats?.recentSessions?.map((session) => (
              <div
                key={session.id}
                className="flex justify-between items-center py-2 border-b border-border-primary last:border-0"
              >
                <div>
                  <code className="text-green-400 text-xs font-mono">
                    {session.id?.substring(0, 16)}...
                  </code>
                  <p className="text-gray-500 text-xs mt-0.5">
                    {new Date(session.startTime).toLocaleString()}
                  </p>
                </div>
                <span
                  className={`text-xs px-2 py-1 rounded-full font-medium ${session.purchased
                      ? 'bg-green-900/30 text-green-400'
                      : 'bg-gray-800 text-gray-400'
                    }`}
                >
                  {session.purchased ? 'Purchased' : 'Browsing'}
                </span>
              </div>
            ))}
            {!stats?.recentSessions?.length && (
              <EmptyState message="No sessions recorded yet" />
            )}
          </div>
        </div>

        <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 hover:border-accent/20 transition-all">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-accent" />
              Latest Predictions
            </h2>
            <a
              href="/dashboard/predictions"
              className="text-xs text-accent hover:underline flex items-center gap-1"
            >
              View all <ArrowUpRight className="w-3 h-3" />
            </a>
          </div>
          <div className="space-y-3">
            {stats?.recentPredictions?.map((pred) => (
              <div
                key={pred.id}
                className="flex justify-between items-center py-2 border-b border-border-primary last:border-0"
              >
                <div>
                  <span
                    className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full capitalize font-medium ${pred.decisionStage === 'ready_to_buy'
                        ? 'bg-green-900/30 text-green-400'
                        : pred.decisionStage === 'evaluating'
                          ? 'bg-yellow-900/30 text-yellow-400'
                          : 'bg-gray-800 text-gray-400'
                      }`}
                  >
                    {pred.decisionStage || pred.intent || 'browsing'}
                  </span>
                  <p className="text-gray-500 text-xs mt-1">
                    {pred.modelUsed || 'rule-based'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-16 bg-border-primary rounded-full h-1.5">
                    <div
                      className="bg-accent h-1.5 rounded-full transition-all"
                      style={{
                        width: `${Math.round(
                          (pred.purchaseProbability || pred.confidence || 0) * 100
                        )}%`,
                      }}
                    />
                  </div>
                  <span className="text-white text-sm font-semibold">
                    {Math.round(
                      (pred.purchaseProbability || pred.confidence || 0) * 100
                    )}
                    %
                  </span>
                </div>
              </div>
            ))}
            {!stats?.recentPredictions?.length && (
              <EmptyState message="No predictions generated yet" />
            )}
          </div>
        </div>
      </div>

      {/* Average Behavior */}
      <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 hover:border-accent/20 transition-all">
        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-accent" />
          Average User Behavior
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <MiniStat label="Avg Clicks / Session" value={stats?.avgClicks || 0} />
          <MiniStat label="Avg Hovers" value={stats?.avgHovers || 0} />
          <MiniStat label="Avg Scroll Depth" value={`${stats?.avgScroll || 0}%`} />
          <MiniStat label="Avg Duration" value={`${stats?.avgDuration || 0}s`} />
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  change,
  positive,
}: {
  icon: any;
  label: string;
  value: number;
  change: string;
  positive: boolean;
}) {
  return (
    <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 hover:border-accent/30 transition-all group">
      <div className="flex justify-between items-start mb-4">
        <div className="p-2.5 bg-accent/10 rounded-lg group-hover:bg-accent/20 transition-colors">
          <Icon className="w-5 h-5 text-accent" />
        </div>
        <span
          className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full font-medium ${positive ? 'bg-green-900/30 text-green-400' : 'bg-red-900/30 text-red-400'
            }`}
        >
          {positive ? (
            <TrendingUp className="w-3 h-3" />
          ) : (
            <TrendingDown className="w-3 h-3" />
          )}
          {change}
        </span>
      </div>
      <p className="text-3xl font-bold text-white mb-1">
        {value.toLocaleString()}
      </p>
      <p className="text-text-secondary text-sm">{label}</p>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="text-center p-4 rounded-lg bg-bg-primary/50 hover:bg-bg-primary transition-colors">
      <p className="text-2xl font-bold text-white mb-1">{value}</p>
      <p className="text-text-secondary text-xs">{label}</p>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center py-8">
      <div className="p-3 bg-bg-primary rounded-full inline-block mb-3">
        <BarChart3 className="w-5 h-5 text-gray-500" />
      </div>
      <p className="text-gray-500 text-sm">{message}</p>
    </div>
  );
}