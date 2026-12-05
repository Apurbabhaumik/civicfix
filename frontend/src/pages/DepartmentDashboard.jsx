import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { getDepartmentQueue, updateComplaintStatus } from '../lib/complaintsApi';

const SEVERITY_COLORS = { high: 'text-brick', medium: 'text-amber', low: 'text-teal' };

const NEXT_STATUS = { assigned: 'in_progress', in_progress: 'resolved' };
const NEXT_LABEL = { assigned: 'Start work', in_progress: 'Mark resolved' };

export default function DepartmentDashboard() {
  const { user } = useAuth();
  const [queue, setQueue] = useState(null);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  async function load() {
    try {
      const data = await getDepartmentQueue();
      setQueue(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your queue.');
    }
  }

  useEffect(() => { load(); }, []);

  async function handleAdvance(complaint) {
    const nextStatus = NEXT_STATUS[complaint.status];
    if (!nextStatus) return;
    setUpdatingId(complaint._id);
    try {
      await updateComplaintStatus(complaint._id, nextStatus);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update status.');
    } finally {
      setUpdatingId(null);
    }
  }

  const open = queue?.filter((c) => c.status !== 'resolved') || [];
  const resolvedCount = queue?.filter((c) => c.status === 'resolved').length || 0;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-amber">Department staff</p>
        <h1 className="mt-2 font-display text-3xl text-ink">{user.name}'s queue</h1>

        {queue && (
          <div className="ledger-rule mt-8 grid grid-cols-2 gap-6 pt-6 sm:grid-cols-3">
            <div><p className="font-display text-2xl text-ink">{open.length}</p><p className="text-sm text-slate">Open, by priority</p></div>
            <div><p className="font-display text-2xl text-teal">{resolvedCount}</p><p className="text-sm text-slate">Resolved</p></div>
          </div>
        )}

        {error && <p className="mt-4 rounded-sm bg-brick-soft px-4 py-3 text-sm text-brick">{error}</p>}

        <h2 className="mt-10 font-display text-xl text-ink">Prioritized queue</h2>
        <div className="ledger-rule mt-4">
          {open.map((c) => (
            <div key={c._id} className="ledger-rule flex items-center justify-between gap-4 py-4 first:border-t-0">
              <Link to={`/complaints/${c._id}`} className="min-w-0 flex-1 hover:underline">
                <p className="truncate font-medium text-ink">{c.description}</p>
                <p className="text-xs text-slate">
                  <span className={`font-semibold ${SEVERITY_COLORS[c.severity]}`}>{c.severity}</span>
                  {' · '}Priority {c.priorityScore} · Reported by {c.citizen?.name}
                </p>
              </Link>
              {NEXT_STATUS[c.status] && (
                <Button
                  variant="outline"
                  className="shrink-0 !py-1.5 !text-xs"
                  isLoading={updatingId === c._id}
                  onClick={() => handleAdvance(c)}
                >
                  {NEXT_LABEL[c.status]}
                </Button>
              )}
            </div>
          ))}
          {open.length === 0 && queue && <p className="py-6 text-sm text-slate">Queue is clear — nice work.</p>}
        </div>
      </div>
    </div>
  );
}
