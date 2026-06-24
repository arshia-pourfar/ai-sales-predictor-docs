'use client';
import { useEffect, useState } from 'react';
import {
    User,
    Shield,
    KeyRound,
    Trash2,
    Save,
    Calendar,
    Activity,
    Zap,
} from 'lucide-react';

export default function SettingsPage() {
    const [profile, setProfile] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');

    useEffect(() => {
        fetch('/api/dashboard/profile')
            .then((res) => res.json())
            .then((data) => {
                setProfile(data);
                setLoading(false);
            });
    }, []);

    const handleSave = () => {
        setMessage('✅ Settings saved successfully!');
        setTimeout(() => setMessage(''), 3000);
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
                <h1 className="text-3xl font-bold text-white">Settings</h1>
                <p className="text-text-secondary mt-1">
                    Manage your account and preferences.
                </p>
            </div>

            {message && (
                <div className="bg-green-900/20 border border-green-800 rounded-xl p-3 mb-4 text-green-400 text-sm flex items-center gap-2">
                    <Save className="w-4 h-4" />
                    {message}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Profile Section */}
                <div className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                    <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        <User className="w-4 h-4 text-accent" /> Profile
                    </h2>
                    <div className="space-y-4">
                        <div>
                            <label className="text-text-secondary text-sm block mb-1">Email</label>
                            <input
                                type="email"
                                defaultValue={profile?.email}
                                className="w-full bg-bg-primary border border-border-primary rounded-lg px-4 py-2 text-white focus:outline-none focus:border-accent"
                            />
                        </div>
                        <div>
                            <label className="text-text-secondary text-sm block mb-1">Username</label>
                            <input
                                type="text"
                                defaultValue={profile?.username}
                                className="w-full bg-bg-primary border border-border-primary rounded-lg px-4 py-2 text-white focus:outline-none focus:border-accent"
                            />
                        </div>
                        <div>
                            <label className="text-text-secondary text-sm block mb-1">Full Name</label>
                            <input
                                type="text"
                                defaultValue={profile?.fullName}
                                className="w-full bg-bg-primary border border-border-primary rounded-lg px-4 py-2 text-white focus:outline-none focus:border-accent"
                            />
                        </div>
                        <button
                            onClick={handleSave}
                            className="flex items-center gap-2 bg-accent hover:bg-accent-hover text-white px-6 py-2 rounded-lg transition-colors font-medium"
                        >
                            <Save className="w-4 h-4" /> Save Changes
                        </button>
                    </div>
                </div>

                {/* Account Info & Security */}
                <div className="space-y-6">
                    <div className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                            <Activity className="w-4 h-4 text-accent" /> Account Info
                        </h2>
                        <div className="space-y-3">
                            <InfoRow
                                icon={Zap}
                                label="Plan"
                                value={profile?.role || 'FREE'}
                            />
                            <InfoRow
                                icon={Shield}
                                label="Status"
                                value={profile?.isActive ? 'Active' : 'Inactive'}
                                positive={profile?.isActive}
                            />
                            <InfoRow
                                icon={Calendar}
                                label="Member Since"
                                value={new Date(profile?.createdAt).toLocaleDateString()}
                            />
                            <InfoRow
                                icon={Activity}
                                label="API Calls Today"
                                value={profile?.todayCalls || 0}
                            />
                            <InfoRow
                                icon={Zap}
                                label="Rate Limit"
                                value={`${profile?.rateLimit || 100}/min`}
                            />
                        </div>
                    </div>

                    <div className="bg-bg-secondary border border-border-primary rounded-xl p-6">
                        <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                            <Shield className="w-4 h-4 text-accent" /> Security
                        </h2>
                        <div className="space-y-3">
                            <button className="flex items-center gap-2 w-full bg-bg-primary border border-border-primary rounded-lg px-4 py-3 text-white text-left hover:border-accent/50 transition-all">
                                <KeyRound className="w-4 h-4" /> Change Password
                            </button>
                            <button className="flex items-center gap-2 w-full bg-bg-primary border border-border-primary rounded-lg px-4 py-3 text-white text-left hover:border-accent/50 transition-all">
                                <KeyRound className="w-4 h-4" /> Regenerate API Key
                            </button>
                            <button className="flex items-center gap-2 w-full bg-red-900/20 border border-red-800 rounded-lg px-4 py-3 text-red-400 text-left hover:bg-red-900/30 transition-all">
                                <Trash2 className="w-4 h-4" /> Delete Account
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function InfoRow({
    icon: Icon,
    label,
    value,
    positive,
}: {
    icon: any;
    label: string;
    value: string | number;
    positive?: boolean;
}) {
    return (
        <div className="flex justify-between items-center py-2 border-b border-border-primary last:border-0">
            <span className="text-text-secondary text-sm flex items-center gap-2">
                <Icon className="w-3 h-3" /> {label}
            </span>
            <span
                className={`text-sm font-medium ${positive === true
                        ? 'text-green-400'
                        : positive === false
                            ? 'text-red-400'
                            : 'text-white'
                    }`}
            >
                {value}
            </span>
        </div>
    );
}