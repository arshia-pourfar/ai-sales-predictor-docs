'use client';
import { useState } from 'react';

export default function LoginPage() {
    const [form, setForm] = useState({ email: '', password: '' });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const res = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form),
                credentials: 'include',
            });

            const data = await res.json();

            if (data.status === 'success') {
                // ⭐ مستقیم ریدایرکت کن
                window.location.href = '/dashboard';
            } else {
                setError(data.message || 'Login failed');
            }
        } catch {
            setError('Cannot connect to server');
        }
        setLoading(false);
    };

    return (
        <div className="min-h-screen bg-bg-primary flex items-center justify-center p-4">
            <div className="bg-bg-secondary border border-border-primary rounded-xl p-8 w-full max-w-md">
                <h1 className="text-3xl font-bold text-white mb-2">Sign In</h1>
                <p className="text-text-secondary mb-6">Log in to access your dashboard.</p>

                {error && (
                    <div className="bg-red-900/20 border border-red-800 rounded-xl p-3 mb-4 text-red-300 text-sm">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        type="email"
                        placeholder="Email"
                        value={form.email}
                        onChange={e => setForm({ ...form, email: e.target.value })}
                        className="w-full bg-bg-primary border border-border-primary rounded-lg px-4 py-3 text-white"
                        required
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        value={form.password}
                        onChange={e => setForm({ ...form, password: e.target.value })}
                        className="w-full bg-bg-primary border border-border-primary rounded-lg px-4 py-3 text-white"
                        required
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-accent hover:bg-accent-hover text-white font-semibold py-3 rounded-lg transition-colors"
                    >
                        {loading ? 'Signing in...' : 'Sign In'}
                    </button>
                </form>
            </div>
        </div>
    );
}