import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { severityIcon } from '../lib/leafletIcons';
import SiteHeader from '../components/SiteHeader';
import Button from '../components/Button';
import FormField, { inputClasses } from '../components/FormField';
import {
  getWorkload,
  getResolutionStats,
  getComplaintsForMap,
  getDepartments,
  runSimulation,
} from '../lib/complaintsApi';

const CATEGORY_LABELS = {
  pothole: 'Pothole', garbage: 'Garbage', water_leakage: 'Water leakage',
  streetlight: 'Streetlight', other: 'Other',
};

export default function AdminAnalytics() {
  const [workload, setWorkload] = useState(null);
  const [resolutionStats, setResolutionStats] = useState(null);
  const [mapComplaints, setMapComplaints] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [error, setError] = useState('');

  const [simDeptId, setSimDeptId] = useState('');
  const [simStaff, setSimStaff] = useState(2);
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  useEffect(() => {
    Promise.all([getWorkload(), getResolutionStats(), getComplaintsForMap(), getDepartments()])
      .then(([w, r, m, d]) => {
        setWorkload(w);
        setResolutionStats(r);
        setMapComplaints(m);
        setDepartments(d);
        if (d.length) setSimDeptId(d[0]._id);
      })
      .catch((err) => setError(err.response?.data?.message || 'Could not load analytics.'));
  }, []);

  async function handleSimulate(e) {
    e.preventDefault();
    setSimLoading(true);
    setSimResult(null);
    try {
      const result = await runSimulation(simDeptId, simStaff);
      setSimResult(result);
    } catch (err) {
      setError(err.response?.data?.message || 'Simulation failed.');
    } finally {
      setSimLoading(false);
    }
  }

  const workloadChartData = workload?.map((w) => ({
    name: w.department.name.replace(' Department', '').replace(' & ', ' & \n'),
    Open: w.open,
    'In Progress': w.inProgress,
    Resolved: w.resolved,
    Overdue: w.overdue,
  }));

  const resolutionChartData = resolutionStats?.map((s) => ({
    name: CATEGORY_LABELS[s._id] || s._id,
    'Avg. days to resolve': Math.round(s.avgDays * 10) / 10,
  }));

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-brick">Admin</p>
        <h1 className="mt-2 font-display text-3xl text-ink">Analytics &amp; decision support</h1>

        {error && <p className="mt-4 rounded-sm bg-brick-soft px-4 py-3 text-sm text-brick">{error}</p>}

        {/* Workload chart */}
        <section className="mt-10">
          <h2 className="font-display text-xl text-ink">Department workload</h2>
          <div className="mt-4 h-72 rounded-sm border border-line bg-paper-raised p-4">
            {workloadChartData && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workloadChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#c7cec6" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Open" fill="#c47a1f" />
                  <Bar dataKey="In Progress" fill="#1f6f63" />
                  <Bar dataKey="Resolved" fill="#5c6b67" />
                  <Bar dataKey="Overdue" fill="#a63d2f" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* Resolution time chart */}
        <section className="mt-10">
          <h2 className="font-display text-xl text-ink">Average resolution time by category</h2>
          <div className="mt-4 h-64 rounded-sm border border-line bg-paper-raised p-4">
            {resolutionChartData && resolutionChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={resolutionChartData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#c7cec6" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="Avg. days to resolve" fill="#1f6f63" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="flex h-full items-center justify-center text-sm text-slate">
                No resolved complaints yet — stats appear once some are marked resolved.
              </p>
            )}
          </div>
        </section>

        {/* Hotspot map */}
        <section className="mt-10">
          <h2 className="font-display text-xl text-ink">Hotspot map</h2>
          <p className="mt-1 text-sm text-slate">Red = high severity, amber = medium, teal = low.</p>
          <div className="mt-4 overflow-hidden rounded-sm border border-line">
            {mapComplaints && (
              <MapContainer
                center={mapComplaints[0]?.location.coordinates.slice().reverse() || [31.634, 74.8723]}
                zoom={13}
                style={{ height: '360px', width: '100%' }}
              >
                <TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                {mapComplaints.map((c) => {
                  const [lng, lat] = c.location.coordinates;
                  return (
                    <Marker key={c._id} position={[lat, lng]} icon={severityIcon(c.severity)}>
                      <Popup>
                        <strong className="capitalize">{c.category.replace('_', ' ')}</strong> · {c.severity} severity
                        <br />
                        Priority {c.priorityScore} · {c.status.replace('_', ' ')}
                      </Popup>
                    </Marker>
                  );
                })}
              </MapContainer>
            )}
          </div>
        </section>

        {/* What-if simulation */}
        <section className="mt-10">
          <h2 className="font-display text-xl text-ink">What-if staffing simulation</h2>
          <p className="mt-1 max-w-xl text-sm text-slate">
            A simplified, explainable model — not a full discrete-event simulation. See the note in the result below.
          </p>

          <form onSubmit={handleSimulate} className="mt-4 flex flex-wrap items-end gap-4 rounded-sm border border-line bg-paper-raised p-5">
            <FormField label="Department">
              <select className={inputClasses} value={simDeptId} onChange={(e) => setSimDeptId(e.target.value)}>
                {departments.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
              </select>
            </FormField>
            <FormField label="Additional staff">
              <input
                type="number"
                min={0}
                max={20}
                className={`${inputClasses} w-28`}
                value={simStaff}
                onChange={(e) => setSimStaff(e.target.value)}
              />
            </FormField>
            <Button type="submit" isLoading={simLoading}>Run simulation</Button>
          </form>

          {simResult && (
            <div className="mt-4 rounded-sm border border-line bg-paper-raised p-5">
              <p className="text-sm text-ink-soft">
                Adding <strong className="text-ink">{simResult.newStaff - simResult.currentStaff}</strong> staff to{' '}
                <strong className="text-ink">{simResult.department}</strong> ({simResult.currentStaff} → {simResult.newStaff}):
              </p>
              <div className="mt-3 grid grid-cols-2 gap-6 sm:grid-cols-3">
                <div><p className="font-display text-2xl text-ink">{simResult.currentAvgResolutionDays}d</p><p className="text-xs text-slate">Current avg.</p></div>
                <div><p className="font-display text-2xl text-teal">{simResult.projectedAvgResolutionDays}d</p><p className="text-xs text-slate">Projected avg.</p></div>
                <div><p className="font-display text-2xl text-amber">{simResult.improvementPercent}%</p><p className="text-xs text-slate">Faster</p></div>
              </div>
              <p className="mt-4 text-xs italic text-slate">{simResult.modelNote}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
