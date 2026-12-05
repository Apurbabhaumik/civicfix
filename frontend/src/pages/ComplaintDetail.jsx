import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import '../lib/leafletIcons';
import SiteHeader from '../components/SiteHeader';
import StatusTimeline from '../components/StatusTimeline';
import Button from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { getComplaintById, updateComplaintStatus } from '../lib/complaintsApi';

const NEXT_STATUS = {
  assigned: 'in_progress',
  in_progress: 'resolved',
};
const NEXT_LABEL = {
  assigned: 'Mark as In Progress',
  in_progress: 'Mark as Resolved',
};

export default function ComplaintDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [complaint, setComplaint] = useState(null);
  const [error, setError] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  async function load() {
    try {
      const data = await getComplaintById(id);
      setComplaint(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load this complaint.');
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleAdvance() {
    const nextStatus = NEXT_STATUS[complaint.status];
    if (!nextStatus) return;
    setIsUpdating(true);
    try {
      const updated = await updateComplaintStatus(id, nextStatus);
      setComplaint(updated);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update status.');
    } finally {
      setIsUpdating(false);
    }
  }

  const canUpdate = ['department_staff', 'admin'].includes(user.role) && NEXT_STATUS[complaint?.status];

  if (error) {
    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader />
        <div className="mx-auto max-w-xl px-6 py-16 text-center">
          <p className="rounded-sm bg-brick-soft px-4 py-3 text-sm text-brick">{error}</p>
          <Link to="/" className="mt-6 inline-block"><Button variant="outline">Back home</Button></Link>
        </div>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader />
        <p className="px-6 py-16 text-center text-sm text-slate">Loading…</p>
      </div>
    );
  }

  const [lng, lat] = complaint.location.coordinates;

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal">
          Complaint #{complaint._id.slice(-6).toUpperCase()}
        </p>
        <h1 className="mt-2 font-display text-2xl text-ink">{complaint.description}</h1>

        <div className="mt-8 rounded-sm border border-line bg-paper-raised p-6">
          <StatusTimeline timeline={complaint.timeline} currentStatus={complaint.status} />
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <h2 className="font-display text-lg text-ink">Details</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate">Category</dt><dd className="font-medium capitalize text-ink">{complaint.category.replace('_', ' ')}</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Severity</dt><dd className="font-medium capitalize text-ink">{complaint.severity}</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Priority score</dt><dd className="font-medium text-ink">{complaint.priorityScore} / 100</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Department</dt><dd className="font-medium text-ink">{complaint.assignedDepartment?.name || 'Unassigned'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Est. resolution</dt><dd className="font-medium text-teal">{complaint.estimatedResolutionDays} days</dd></div>
              {complaint.citizen?.name && (
                <div className="flex justify-between"><dt className="text-slate">Reported by</dt><dd className="font-medium text-ink">{complaint.citizen.name}</dd></div>
              )}
            </dl>

            {canUpdate && (
              <Button className="mt-6" isLoading={isUpdating} onClick={handleAdvance}>
                {NEXT_LABEL[complaint.status]}
              </Button>
            )}
          </div>

          <div>
            <h2 className="font-display text-lg text-ink">Location</h2>
            <div className="mt-3 overflow-hidden rounded-sm border border-line">
              <MapContainer center={[lat, lng]} zoom={16} style={{ height: '220px', width: '100%' }} dragging={false} zoomControl={false} scrollWheelZoom={false}>
                <TileLayer
                  attribution='&copy; OpenStreetMap contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <Marker position={[lat, lng]} />
              </MapContainer>
            </div>
            {complaint.photoUrl && (
              <img
                src={`${import.meta.env.VITE_API_URL?.replace('/api/v1', '') || 'http://localhost:5000'}${complaint.photoUrl}`}
                alt="Complaint"
                className="mt-4 w-full rounded-sm border border-line object-cover"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
