import { useState } from 'react';
import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader';
import Button from '../components/Button';
import FormField, { inputClasses } from '../components/FormField';
import LocationPicker from '../components/LocationPicker';
import { fileComplaint } from '../lib/complaintsApi';

const CATEGORY_LABELS = {
  pothole: 'Pothole',
  garbage: 'Garbage',
  water_leakage: 'Water leakage',
  streetlight: 'Streetlight',
  other: 'Other',
};

const SEVERITY_COLORS = { high: 'text-brick', medium: 'text-amber', low: 'text-teal' };

export default function ReportIssue() {
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState(null);
  const [coords, setCoords] = useState(null); // [lat, lng]
  const [address, setAddress] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!coords) {
      setError('Please set a location on the map before submitting.');
      return;
    }

    setIsLoading(true);
    try {
      const complaint = await fileComplaint({
        description,
        latitude: coords[0],
        longitude: coords[1],
        address,
        photo,
      });
      setResult(complaint);
    } catch (err) {
      const messages = err.response?.data?.errors?.length
        ? err.response.data.errors.join(' ')
        : err.response?.data?.message;
      setError(messages || 'Could not submit your complaint. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }

  if (result) {
    return (
      <div className="min-h-screen bg-paper">
        <SiteHeader />
        <div className="mx-auto max-w-xl px-6 py-16">
          <p className="text-sm font-semibold uppercase tracking-wide text-teal">Submitted</p>
          <h1 className="mt-2 font-display text-3xl text-ink">Here's how your report was processed</h1>
          <p className="mt-2 text-ink-soft">
            This is exactly what the NLP/priority pipeline decided — nothing hidden.
          </p>

          <div className="ticket-notch mt-8 rounded-sm border border-line bg-paper-raised p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate">
              Complaint #{result._id.slice(-6).toUpperCase()}
            </p>
            <h2 className="mt-2 font-display text-lg text-ink">{result.description}</h2>

            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate">Category</dt><dd className="font-medium text-ink">{CATEGORY_LABELS[result.category]} <span className="text-xs text-slate">({Math.round(result.categoryConfidence * 100)}% confidence)</span></dd></div>
              <div className="flex justify-between"><dt className="text-slate">Severity</dt><dd className={`font-medium ${SEVERITY_COLORS[result.severity]}`}>{result.severity}</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Priority score</dt><dd className="font-medium text-ink">{result.priorityScore} / 100</dd></div>
              {result.isDuplicate && (
                <div className="flex justify-between"><dt className="text-slate">Duplicate detected</dt><dd className="font-medium text-amber">Yes — similar report found nearby</dd></div>
              )}
              <div className="flex justify-between"><dt className="text-slate">Status</dt><dd className="font-medium text-ink capitalize">{result.status.replace('_', ' ')}</dd></div>
              <div className="flex justify-between"><dt className="text-slate">Est. resolution</dt><dd className="font-medium text-teal">{result.estimatedResolutionDays} days</dd></div>
            </dl>

            {result.priorityBreakdown && (
              <div className="mt-5 border-t border-line pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate">Why this priority score</p>
                <ul className="mt-2 space-y-1 text-xs text-ink-soft">
                  <li>Severity contribution: {result.priorityBreakdown.severityWeight} / 40</li>
                  <li>Duplicate pressure: {result.priorityBreakdown.duplicateWeight} / 25</li>
                  <li>Category weight: {result.priorityBreakdown.categoryWeight} / 20</li>
                  <li>Age weight: {result.priorityBreakdown.ageWeight} / 15</li>
                </ul>
              </div>
            )}
          </div>

          <div className="mt-6 flex gap-3">
            <Link to="/dashboard"><Button>Go to my complaints</Button></Link>
            <Button variant="outline" onClick={() => { setResult(null); setDescription(''); setCoords(null); setPhoto(null); }}>
              File another
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />
      <div className="mx-auto max-w-xl px-6 py-16">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal">Report an issue</p>
        <h1 className="mt-2 font-display text-3xl text-ink">What's going on?</h1>
        <p className="mt-2 text-ink-soft">Describe the issue, add a photo if you have one, and pin the location.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          <FormField label="Description">
            <textarea
              required
              minLength={10}
              maxLength={1000}
              rows={4}
              placeholder="e.g. Large pothole near the bus stop, causing traffic to swerve."
              className={inputClasses}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>

          <FormField label="Photo (optional)">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => setPhoto(e.target.files?.[0] || null)}
              className="block w-full text-sm text-ink-soft file:mr-4 file:rounded-sm file:border-0 file:bg-ink file:px-4 file:py-2 file:text-sm file:font-semibold file:text-paper hover:file:bg-ink-soft"
            />
          </FormField>

          <FormField label="Location">
            <LocationPicker value={coords} onChange={setCoords} />
          </FormField>

          <FormField label="Landmark / address (optional)">
            <input
              className={inputClasses}
              placeholder="e.g. Opposite City Park, MG Road"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </FormField>

          {error && (
            <p role="alert" className="rounded-sm bg-brick-soft px-3.5 py-2.5 text-sm text-brick">
              {error}
            </p>
          )}

          <Button type="submit" isLoading={isLoading} className="w-full">
            Submit report
          </Button>
        </form>
      </div>
    </div>
  );
}
