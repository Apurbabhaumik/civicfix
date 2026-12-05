import { useEffect, useState } from 'react';
import SiteHeader from '../components/SiteHeader';
import { getUsers, updateUser, getDepartments } from '../lib/complaintsApi';

const ROLES = ['citizen', 'department_staff', 'admin'];

export default function AdminUsers() {
  const [users, setUsers] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState('');
  const [savingId, setSavingId] = useState(null);

  async function load() {
    try {
      const [u, d] = await Promise.all([getUsers(), getDepartments()]);
      setUsers(u);
      setDepartments(d);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load users.');
    }
  }

  useEffect(() => { load(); }, []);

  async function handleRoleChange(user, role) {
    setSavingId(user.id);
    try {
      await updateUser(user.id, { role, department: role === 'department_staff' ? user.department?._id || departments[0]?._id : null });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user.');
    } finally {
      setSavingId(null);
    }
  }

  async function handleDepartmentChange(user, departmentId) {
    setSavingId(user.id);
    try {
      await updateUser(user.id, { department: departmentId });
      await load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update user.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-brick">Admin</p>
        <h1 className="mt-2 font-display text-3xl text-ink">Users &amp; departments</h1>

        {error && <p className="mt-4 rounded-sm bg-brick-soft px-4 py-3 text-sm text-brick">{error}</p>}

        <div className="mt-8 overflow-x-auto rounded-sm border border-line">
          <table className="w-full text-left text-sm">
            <thead className="bg-paper-raised text-xs uppercase tracking-wide text-slate">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Department</th>
              </tr>
            </thead>
            <tbody>
              {users?.map((u) => (
                <tr key={u.id} className="ledger-rule">
                  <td className="px-4 py-3 font-medium text-ink">{u.name}</td>
                  <td className="px-4 py-3 text-ink-soft">{u.email}</td>
                  <td className="px-4 py-3">
                    <select
                      className="rounded-sm border border-line bg-paper-raised px-2 py-1 text-sm disabled:opacity-50"
                      value={u.role}
                      disabled={savingId === u.id}
                      onChange={(e) => handleRoleChange(u, e.target.value)}
                    >
                      {ROLES.map((r) => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    {u.role === 'department_staff' ? (
                      <select
                        className="rounded-sm border border-line bg-paper-raised px-2 py-1 text-sm disabled:opacity-50"
                        value={u.department?._id || ''}
                        disabled={savingId === u.id}
                        onChange={(e) => handleDepartmentChange(u, e.target.value)}
                      >
                        {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                      </select>
                    ) : (
                      <span className="text-slate">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
