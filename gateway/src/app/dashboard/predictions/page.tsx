'use client';
import { useEffect, useState } from 'react';
import {
    BrainCircuit,
    Cpu,
    Target,
    Zap,
    TrendingUp,
    BarChart3,
} from 'lucide-react';

export default function PredictionsPage() {
    const [predictions, setPredictions] = useState<any[]>([]);
    const [modelInfo, setModelInfo] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        Promise.all([
            fetch('/api/dashboard/predictions').then((r) => r.json()),
            fetch('/api/dashboard/model-info').then((r) => r.json()),
        ])
            .then(([predData, modelData]) => {
                setPredictions(predData.predictions || []);
                setModelInfo(modelData);
                setLoading(false);
            })
            .catch(() => {
                setError('Failed to load predictions');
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
                <p className="text-text-secondary text-sm">Loading predictions...</p>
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
                <h1 className="text-3xl font-bold text-white">Predictions</h1>
                <p className="text-text-secondary mt-1">
                    ML model predictions and performance metrics.
                </p>
            </div>

            {/* Model Info Card */}
            <div className="bg-bg-secondary border border-accent/20 rounded-xl p-6 mb-8 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <BrainCircuit className="w-24 h-24 text-accent" />
                </div>
                <div className="relative z-10">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="p-3 bg-accent/10 rounded-xl">
                            <Cpu className="w-8 h-8 text-accent" />
                        </div>
                        <div>
                            <h2 className="text-xl font-semibold text-white">
                                Random Forest Classifier
                            </h2>
                            <p className="text-text-secondary text-sm">
                                v1.0 • {modelInfo?.trainingSamples || 0} training samples
                            </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        <MiniInfo icon={Target} label="Accuracy" value={`${modelInfo?.accuracy || 90}%`} />
                        <MiniInfo icon={BarChart3} label="Features" value={modelInfo?.featureCount || 11} />
                        <MiniInfo icon={Zap} label="Predictions" value={predictions.length} />
                        <MiniInfo icon={TrendingUp} label="Avg Confidence" value={`${modelInfo?.avgConfidence || 0}%`} />
                    </div>
                </div>
            </div>

            {/* Predictions Table */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="border-b border-border-primary bg-bg-primary/50">
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Session</th>
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Intent</th>
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Confidence</th>
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Budget</th>
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Mouse Pattern</th>
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Device</th>
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Model</th>
                                <th className="text-left p-4 text-text-secondary text-sm font-medium">Time</th>
                            </tr>
                        </thead>
                        <tbody>
                            {predictions.map((pred) => (
                                <tr
                                    key={pred.id}
                                    className="border-b border-border-primary hover:bg-bg-primary/50 transition-colors"
                                >
                                    <td className="p-4">
                                        <code className="text-green-400 text-xs font-mono">
                                            {pred.sessionId?.substring(0, 12)}...
                                        </code>
                                    </td>
                                    <td className="p-4">
                                        <span
                                            className={`inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full capitalize font-medium ${pred.decisionStage === 'ready_to_buy'
                                                    ? 'bg-green-900/30 text-green-400'
                                                    : pred.decisionStage === 'evaluating'
                                                        ? 'bg-yellow-900/30 text-yellow-400'
                                                        : 'bg-gray-800 text-gray-400'
                                                }`}
                                        >
                                            {(pred.decisionStage || pred.intent || 'browsing').replace(
                                                /_/g,
                                                ' '
                                            )}
                                        </span>
                                    </td>
                                    <td className="p-4">
                                        <div className="flex items-center gap-2">
                                            <div className="w-16 bg-border-primary rounded-full h-1.5">
                                                <div
                                                    className="bg-accent h-1.5 rounded-full"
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
                                    </td>
                                    <td className="p-4 text-white text-sm">
                                        {pred.estimatedBudget || '—'}
                                    </td>
                                    <td className="p-4 text-white text-sm capitalize">
                                        {pred.mousePattern?.replace(/_/g, ' ') || '—'}
                                    </td>
                                    <td className="p-4 text-white text-sm">
                                        {pred.deviceType || '—'}
                                    </td>
                                    <td className="p-4 text-text-secondary text-xs">
                                        {pred.modelUsed || 'rule-based'}
                                    </td>
                                    <td className="p-4 text-text-secondary text-xs whitespace-nowrap">
                                        {new Date(pred.createdAt).toLocaleString()}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                {predictions.length === 0 && (
                    <div className="text-center py-16">
                        <div className="p-4 bg-bg-primary rounded-full inline-block mb-4">
                            <BrainCircuit className="w-8 h-8 text-gray-500" />
                        </div>
                        <p className="text-gray-400 font-medium">No predictions yet</p>
                        <p className="text-gray-500 text-sm mt-1">
                            Predictions will appear once users interact with your store
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}

function MiniInfo({
    icon: Icon,
    label,
    value,
}: {
    icon: any;
    label: string;
    value: string | number;
}) {
    return (
        <div className="text-center p-4 rounded-lg bg-bg-primary/50">
            <Icon className="w-5 h-5 text-accent mx-auto mb-2" />
            <p className="text-xl font-bold text-white">{value}</p>
            <p className="text-text-secondary text-xs">{label}</p>
        </div>
    );
}