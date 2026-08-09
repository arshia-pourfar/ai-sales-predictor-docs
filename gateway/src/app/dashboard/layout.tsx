import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  BrainCircuit,
  LayoutDashboard,
  ListOrdered,
  BarChart3,
  KeyRound,
  Settings,
  BookOpen,
  FlaskConical,
  LogOut,
  Sparkles,
  Store,
  Users,
} from 'lucide-react';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;

  if (!token) {
    redirect('/login?from=/dashboard');
  }

  const navItems = [
    { href: '/dashboard', icon: LayoutDashboard, label: 'Overview' },
    { href: '/dashboard/store', icon: Store, label: 'Store' },
    { href: '/dashboard/customers', icon: Users, label: 'Customers' },
    { href: '/dashboard/sessions', icon: ListOrdered, label: 'Sessions' },
    { href: '/dashboard/analytics', icon: BarChart3, label: 'Analytics' },
    { href: '/dashboard/analytics/products', icon: BarChart3, label: 'Product Analytics' },
    { href: '/dashboard/predictions', icon: BrainCircuit, label: 'Predictions' },
    { href: '/dashboard/api-keys', icon: KeyRound, label: 'API Keys' },
    { href: '/dashboard/settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <div className="min-h-screen bg-bg-primary flex">
      {/* Sidebar */}
      <aside className="w-64 bg-bg-secondary border-r border-border-primary p-6 flex flex-col shrink-0">
        <div className="mb-8">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 text-xl font-bold text-white hover:text-accent transition-colors"
          >
            <div className="p-1.5 bg-accent/10 rounded-lg">
              <BrainCircuit className="w-5 h-5 text-accent" />
            </div>
            <span className="bg-gradient-to-r from-white to-white/70 bg-clip-text">
              AI Predictor
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems.map(({ href, icon: Icon, label }) => (
            <Link
              key={href}
              href={href}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-text-secondary hover:text-white hover:bg-border-primary transition-all text-sm group"
            >
              <Icon className="w-4 h-4 group-hover:text-accent transition-colors" />
              <span>{label}</span>
            </Link>
          ))}
        </nav>

        <div className="border-t border-border-primary pt-4 mt-4 space-y-2">
          <Link
            href="/docs"
            className="flex items-center gap-2 text-text-secondary hover:text-white text-sm transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            <span>Documentation</span>
          </Link>
          <Link
            href="/playground"
            className="flex items-center gap-2 text-text-secondary hover:text-white text-sm transition-colors"
          >
            <FlaskConical className="w-4 h-4" />
            <span>Playground</span>
          </Link>
          <a
            href="/api/auth/logout"
            className="flex items-center gap-2 text-red-400 hover:text-red-300 text-sm cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </a>
        </div>

        <div className="mt-4 p-3 bg-accent/5 border border-accent/10 rounded-xl">
          <div className="flex items-center gap-2 text-accent text-xs mb-1">
            <Sparkles className="w-3 h-3" />
            <span className="font-semibold">ML Engine Active</span>
          </div>
          <p className="text-text-secondary text-xs">
            Random Forest v1.0 ready
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-8 overflow-y-auto">{children}</main>
    </div>
  );
}