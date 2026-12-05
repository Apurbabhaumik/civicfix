import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { getMyComplaints } from '../lib/complaintsApi';

const STATUS_COLORS = {
  submitted: 'bg-slate/20 text-ink-soft',
  classified: 'bg-slate/20 text-ink-soft',
  assigned: 'bg-amber-soft text-amber',
  in_progress: 'bg-teal-soft text-teal',
  resolved: 'bg-teal text-paper',
};

export default function CitizenDashboard() {
  const { user } = useAuth();
  const [complaints, setComplaints] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getMyComplaints()
      .then(setComplaints)
      .catch((err) => setError(err.response?.data?.message || 'Could not load your complaints.'));
  }, []);

  const stats = complaints
    ? {
        total: complaints.length,
        open: complaints.filter((c) => c.status !== 'resolved').length,
        resolved: complaints.filter((c) => c.status === 'resolved').length,
      }
    : null;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-6 py-16">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-teal">Citizen portal</p>
            <h1 className="mt-2 font-display text-3xl text-ink">Welcome back, {user.name.split(' ')[0]}</h1>
          </div>
          <Link to="/report"><Button variant="amber">Report a new issue</Button></Link>
        </div>

        {stats && (
          <div className="ledger-rule mt-8 grid grid-cols-3 gap-6 pt-6">
            <div><p className="font-display text-2xl text-ink">{stats.total}</p><p className="text-sm text-slate">Total reports</p></div>
            <div><p className="font-display text-2xl text-amber">{stats.open}</p><p className="text-sm text-slate">Open</p></div>
            <div><p className="font-display text-2xl text-teal">{stats.resolved}</p><p className="text-sm text-slate">Resolved</p></div>
          </div>
        )}

        <h2 className="mt-10 font-display text-xl text-ink">Your reports</h2>

        {error && <p className="mt-4 rounded-sm bg-brick-soft px-4 py-3 text-sm text-brick">{error}</p>}

        {complaints && complaints.length === 0 && (
          <p className="mt-4 text-sm text-slate">You haven't reported anything yet.</p>
        )}

        <div className="ledger-rule mt-4">
          {complaints?.map((c) => (
            <Link
              key={c._id}
              to={`/complaints/${c._id}`}
              className="ledger-rule flex items-center justify-between gap-4 py-4 first:border-t-0 hover:bg-paper-raised"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-ink">{c.description}</p>
                <p className="text-xs text-slate">
                  {c.assignedDepartment?.name || 'Pending assignment'} · Priority {c.priorityScore}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${STATUS_COLORS[c.status]}`}>
                {c.status.replace('_', ' ')}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
