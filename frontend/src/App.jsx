import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AdminAuthProvider } from './context/AdminAuthContext';
import { HomeHeader } from './components/HomeBranding';
import AdminLayout from './layouts/AdminLayout';
import PublicLayout from './layouts/PublicLayout';
import AdminAnalyticsPage from './pages/admin/AdminAnalyticsPage';
import AdminApplicantsPage from './pages/admin/AdminApplicantsPage';
import AdminJobsPage from './pages/admin/AdminJobsPage';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';
import ApplicationPage from './pages/public/ApplicationPage';
import HomePage from './pages/public/HomePage';
import JobDetailsPage from './pages/public/JobDetailsPage';
import JobsPage from './pages/public/JobsPage';

function NotFoundPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <div className="rounded-3xl border border-ice-200 bg-white p-12 shadow-card">
        <span className="text-xs font-bold uppercase tracking-widest text-royal-600">
          404 &bull; Page Not Found
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-ink">
          The Page You Requested Was Not Found
        </h1>
        <p className="mt-3 text-sm text-ink-muted">
          Explore active career opportunities or return to the JB TALENT home page.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href="/" className="btn-primary">
            Go to Public Website
          </a>
          <Link to="/jobs" className="btn-outline">
            Browse Jobs
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <BrowserRouter basename="/portal">
        <Routes>
          {/* Public Job Seeker Portal */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/jobs/:id" element={<JobDetailsPage />} />
            <Route path="/apply" element={<ApplicationPage />} />
            <Route path="/apply/:jobId" element={<ApplicationPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Separated Admin Interface (Not Exposed Publicly) */}
          <Route path="/admin/login" element={<><HomeHeader /><AdminLoginPage /></>} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="applicants" element={<AdminApplicantsPage />} />
            <Route path="jobs" element={<AdminJobsPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AdminAuthProvider>
  );
}
