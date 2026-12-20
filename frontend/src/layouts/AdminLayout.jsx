import {
  BarChart3,
  Briefcase,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom';
import BrandLogo from '../components/BrandLogo';
import { useAdminAuth } from '../context/AdminAuthContext';

const ADMIN_NAV = [
  { label: 'Dashboard Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Applicant Management', to: '/admin/applicants', icon: Users },
  { label: 'Job Vacancies', to: '/admin/jobs', icon: Briefcase },
  { label: 'Reports & Analytics', to: '/admin/analytics', icon: BarChart3 },
];

export default function AdminLayout() {
  const { isAuthenticated, loading, admin, logout } = useAdminAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-900 text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-gold-400 border-t-transparent" />
          <p className="text-sm font-semibold text-ice-100">Verifying Administrator Session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location }} />;
  }

  const currentNav =
    ADMIN_NAV.find((item) =>
      item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)
    ) || ADMIN_NAV[0];

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-navy-950 via-navy-900 to-navy-950 text-ice-100">
      <div>
        <div className="border-b border-white/10 px-5 py-6">
          <BrandLogo size="sm" dark showText showGroup />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-gold-400/35 bg-navy-950/75 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-gold-300">
            <ShieldCheck className="h-3.5 w-3.5 text-gold-400" />
            Enterprise Admin Suite
          </div>
        </div>

        <nav className="mt-6 space-y-1.5 px-3" aria-label="Admin Navigation">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-royal-600 to-electric-600 text-white shadow-blue-glow ring-1 ring-sky-400/50'
                      : 'text-ice-200/85 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-4">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          className="mb-3 flex items-center justify-between rounded-xl border border-sky-400/25 bg-navy-900/80 px-3.5 py-2.5 text-xs font-semibold text-ice-100 transition-colors hover:border-sky-400 hover:text-white"
        >
          <span>Open Public Portal</span>
          <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
        </a>

        <div className="rounded-xl border border-white/10 bg-navy-950/75 p-3">
          <p className="truncate text-xs font-bold text-white">{admin?.name || 'Administrator'}</p>
          <p className="truncate text-[11px] text-ice-200/70">{admin?.email}</p>
          <button
            type="button"
            onClick={logout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-sky-400/30 bg-royal-600/25 px-3 py-2 text-xs font-bold text-sky-200 transition-colors hover:bg-royal-600 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-softbg">
      {/* Desktop Navy Sidebar */}
      <aside className="hidden w-72 shrink-0 border-r border-navy-900 lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-navy-950/75 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="absolute right-3 top-4 rounded-lg bg-navy-900 p-1.5 text-ice-100 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 shadow-sm backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="rounded-xl border border-slate-200 bg-softbg p-2 text-navy-900 hover:border-electric-600 hover:bg-ice-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-extrabold text-ink sm:text-lg">{currentNav.label}</h1>
              <p className="hidden text-xs text-ink-muted sm:block">
                JB TALENT &bull; Recruitment Operations Command Center &bull; Powered by JB GROUP
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full border border-brandteal-200 bg-brandteal-50 px-3 py-1 text-xs font-semibold text-brandteal-700 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-brandteal-600" />
              Secure Session Active
            </div>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-navy-900 hover:border-electric-600 hover:bg-ice-100 lg:hidden"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
