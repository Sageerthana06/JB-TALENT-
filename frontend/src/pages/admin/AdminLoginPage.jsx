import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import officialLogo from '../../assets/jb-talent-logo.jpg';
import { useAdminAuth } from '../../context/AdminAuthContext';

export default function AdminLoginPage() {
  const { isAuthenticated, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const from = location.state?.from;
  const destination = from?.pathname?.startsWith('/admin/') ? from.pathname + (from.search || '') : '/admin';

  if (isAuthenticated) {
    return <Navigate to={destination} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    // Read the current fields, including values supplied by a password manager.
    const fields = new FormData(e.currentTarget);
    const email = fields.get('email').trim();
    const password = fields.get('password');
    setError('');
    if (!email || !password) {
      setError('Please enter both administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login(email, password);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.message || 'Authentication failed. Check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-royal-700 px-4 py-12">
      <div aria-hidden="true" className="bg-executive-grid pointer-events-none absolute inset-0" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-electric-500/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -right-24 h-96 w-96 rounded-full bg-brandpurple-600/20 blur-3xl"
      />

      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-gold-400/35 bg-white p-8 shadow-premium sm:p-10">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-royal-600 via-sky-400 to-gold-400"
        />
        <div className="text-center">
          <div className="mx-auto flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-white p-0.5 shadow-gold-glow ring-4 ring-gold-400/75">
            <img
              src={officialLogo}
              alt="JB TALENT Official Seal"
              className="h-full w-full rounded-full object-contain"
            />
          </div>

          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-ice-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-royal-700">
            <ShieldCheck className="h-3.5 w-3.5 text-electric-600" />
            Authorized Personnel Only
          </div>

          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">
            JB TALENT Admin Portal
          </h1>
          <p className="mt-1 text-xs font-medium text-ink-muted">
            Connecting Talent. Building Futures. &bull; Powered by JB GROUP
          </p>
        </div>

        <form method="post" onSubmit={handleSubmit} className="mt-7 space-y-5">
          {error && (
            <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-bold uppercase tracking-wider text-navy-900"
            >
              Administrator Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-600" />
              <input
                id="admin-email"
                name="email"
                type="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder="Enter administrator email"
                className="input-field pl-10 text-base sm:text-sm"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-bold uppercase tracking-wider text-navy-900"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-royal-600" />
              <input
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoCapitalize="none"
                spellCheck={false}
                required
                placeholder="Enter your password"
                className="input-field pl-10 pr-11 text-base sm:text-sm"
              />
              <button
                type="button"
                aria-controls="admin-password"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-ink-subtle hover:bg-ice-100 hover:text-royal-600"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-royal w-full justify-center py-3.5 text-sm font-bold"
          >
            {submitting ? 'Authenticating...' : 'Sign In to Admin Console'}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
        <a href="/" className="mt-4 block py-3 text-center text-sm font-semibold text-royal-700 hover:underline">
          Return to JB TALENT
        </a>
      </div>
    </div>
  );
}
