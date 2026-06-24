'use client';
import { useEffect, useState } from 'react';
import {
    KeyRound,
    Plus,
    Copy,
    Trash2,
    CheckCircle2,
    XCircle,
    Eye,
    EyeOff,
    Clock,
    Shield,
} from 'lucide-react';

export default function ApiKeysPage() {
    const [keys, setKeys] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [newKeyName, setNewKeyName] = useState('');
    const [message, setMessage] = useState('');
    const [showNewKey, setShowNewKey] = useState('');
    const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});

    const fetchKeys = async () => {
        const res = await fetch('/api/dashboard/api-keys');
        const data = await res.json();
        setKeys(data.keys || []);
        setLoading(false);
    };

    useEffect(() => {
        fetchKeys();
    }, []);

    const generateKey = async () => {
        const res = await fetch('/api/dashboard/api-keys', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newKeyName || 'Default' }),
        });
        const data = await res.json();
        if (data.key) {
            setShowNewKey(data.key);
            setNewKeyName('');
            fetchKeys();
        }
    };

    const deactivateKey = async (keyId: string) => {
        await fetch(`/api/dashboard/api-keys/${keyId}`, { method: 'DELETE' });
        setMessage('✅ Key deactivated successfully');
        setTimeout(() => setMessage(''), 3000);
        fetchKeys();
    };

    const copyToClipboard = (text: string) => {
        navigator.clipboard.writeText(text);
        setMessage('✅ Copied to clipboard!');
        setTimeout(() => setMessage(''), 2000);
    };

    const toggleVisibility = (keyId: string) => {
        setVisibleKeys((prev) => ({ ...prev, [keyId]: !prev[keyId] }));
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center h-96 gap-4">
                <div className="relative">
                    <div className="w-12 h-12 border-4 border-accent/30 rounded-full" />
                    <div className="absolute top-0 w-12 h-12 border-4 border-transparent border-t-accent rounded-full animate-spin" />
                </div>
            </div>
        );
    }

    return (
        <div>
            <div className="mb-8">
                <h1 className="text-3xl font-bold text-white">API Keys</h1>
                <p className="text-text-secondary mt-1">
                    Manage your API keys for accessing the prediction engine.
                </p>
            </div>

            {message && (
                <div className="bg-green-900/20 border border-green-800 rounded-xl p-3 mb-4 text-green-400 text-sm flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {message}
                </div>
            )}

            {showNewKey && (
                <div className="bg-accent/10 border border-accent/30 rounded-xl p-4 mb-6">
                    <p className="text-white font-semibold mb-2 flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-accent" /> New API Key Generated
                    </p>
                    <code className="text-green-400 text-sm break-all select-all bg-bg-primary p-2 rounded block">
                        {showNewKey}
                    </code>
                    <p className="text-red-400 text-xs mt-2 flex items-center gap-1">
                        <Shield className="w-3 h-3" /> Save this key securely. It won't be shown again.
                    </p>
                </div>
            )}

            {/* Generate New Key */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl p-6 mb-6">
                <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-accent" /> Generate New Key
                </h2>
                <div className="flex gap-4">
                    <input
                        type="text"
                        placeholder="Key name (optional)"
                        value={newKeyName}
                        onChange={(e) => setNewKeyName(e.target.value)}
                        className="flex-1 bg-bg-primary border border-border-primary rounded-lg px-4 py-2 text-white focus:outline-none focus:border-accent"
                    />
                    <button
                        onClick={generateKey}
                        className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white px-6 py-2 rounded-lg transition-colors font-medium"
                    >
                        <Plus className="w-4 h-4" /> Generate
                    </button>
                </div>
            </div>

            {/* Keys Table */}
            <div className="bg-bg-secondary border border-border-primary rounded-xl overflow-hidden">
                <table className="w-full">
                    <thead>
                        <tr className="border-b border-border-primary bg-bg-primary/50">
                            <th className="text-left p-4 text-text-secondary text-sm font-medium">Key</th>
                            <th className="text-left p-4 text-text-secondary text-sm font-medium">Name</th>
                            <th className="text-left p-4 text-text-secondary text-sm font-medium">Status</th>
                            <th className="text-left p-4 text-text-secondary text-sm font-medium">Rate Limit</th>
                            <th className="text-left p-4 text-text-secondary text-sm font-medium">
                                <span className="flex items-center gap-1">
                                    <Clock className="w-3 h-3" /> Last Used
                                </span>
                            </th>
                            <th className="text-left p-4 text-text-secondary text-sm font-medium">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {keys.map((key) => (
                            <tr
                                key={key.id}
                                className="border-b border-border-primary hover:bg-bg-primary/50 transition-colors"
                            >
                                <td className="p-4">
                                    <div className="flex items-center gap-2">
                                        <code className="text-green-400 text-xs font-mono">
                                            {visibleKeys[key.id]
                                                ? key.key
                                                : key.key?.substring(0, 24) + '...'}
                                        </code>
                                        <button
                                            onClick={() => toggleVisibility(key.id)}
                                            className="text-gray-500 hover:text-white transition-colors"
                                        >
                                            {visibleKeys[key.id] ? (
                                                <EyeOff className="w-3 h-3" />
                                            ) : (
                                                <Eye className="w-3 h-3" />
                                            )}
                                        </button>
                                        <button
                                            onClick={() => copyToClipboard(key.key)}
                                            className="text-gray-500 hover:text-accent transition-colors"
                                        >
                                            <Copy className="w-3 h-3" />
                                        </button>
                                    </div>
                                </td>
                                <td className="p-4 text-white text-sm">{key.name}</td>
                                <td className="p-4">
                                    {key.isActive ? (
                                        <span className="inline-flex items-center gap-1 text-xs text-green-400 font-medium">
                                            <CheckCircle2 className="w-3 h-3" /> Active
                                        </span>
                                    ) : (
                                        <span className="inline-flex items-center gap-1 text-xs text-red-400 font-medium">
                                            <XCircle className="w-3 h-3" /> Inactive
                                        </span>
                                    )}
                                </td>
                                <td className="p-4 text-white text-sm font-mono">
                                    {key.rateLimit}/min
                                </td>
                                <td className="p-4 text-text-secondary text-sm">
                                    {key.lastUsedAt
                                        ? new Date(key.lastUsedAt).toLocaleDateString()
                                        : 'Never'}
                                </td>
                                <td className="p-4">
                                    {key.isActive && (
                                        <button
                                            onClick={() => deactivateKey(key.id)}
                                            className="flex items-center gap-1 text-red-400 hover:text-red-300 text-sm transition-colors"
                                        >
                                            <Trash2 className="w-3 h-3" /> Deactivate
                                        </button>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                {keys.length === 0 && (
                    <div className="text-center py-16">
                        <div className="p-4 bg-bg-primary rounded-full inline-block mb-4">
                            <KeyRound className="w-8 h-8 text-gray-500" />
                        </div>
                        <p className="text-gray-400 font-medium">No API keys yet</p>
                        <p className="text-gray-500 text-sm mt-1">
                            Generate your first API key to get started
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}