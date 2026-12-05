import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader';
import { useAuth } from '../context/AuthContext';

export default function AdminDashboard() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-brick">Admin</p>
        <h1 className="mt-2 font-display text-3xl text-ink">City overview</h1>
        <p className="mt-2 text-ink-soft">Signed in as {user.email}.</p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <Link to="/admin/analytics" className="ticket-notch block rounded-sm border border-line bg-paper-raised p-6 hover:border-teal">
            <h2 className="font-display text-xl text-ink">Analytics &amp; hotspot map</h2>
            <p className="mt-2 text-sm text-ink-soft">
              Department workload, resolution-time stats, complaint density map, and the what-if staffing simulation.
            </p>
          </Link>
          <Link to="/admin/users" className="ticket-notch block rounded-sm border border-line bg-paper-raised p-6 hover:border-teal">
            <h2 className="font-display text-xl text-ink">Users &amp; departments</h2>
            <p className="mt-2 text-sm text-ink-soft">
              View all accounts, change roles, and assign department staff to the right queue.
            </p>
          </Link>
        </div>
      </div>
    </div>
  );
}
