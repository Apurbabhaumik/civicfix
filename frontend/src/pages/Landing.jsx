import { Link } from 'react-router-dom';
import SiteHeader from '../components/SiteHeader';
import SiteFooter from '../components/SiteFooter';
import Button from '../components/Button';

const stats = [
  { value: '4.2 days', label: 'avg. resolution time, down from 11' },
  { value: '31%', label: 'of reports flagged as duplicates' },
  { value: '92%', label: 'auto-routed with no manual review' },
];

const steps = [
  {
    n: '01',
    title: 'A citizen reports an issue',
    body: 'Category, a short description, a photo, and a map pin — filed in under a minute, from any phone.',
  },
  {
    n: '02',
    title: 'The system reads, scores, and routes it',
    body: 'NLP classifies the issue, estimates severity, checks for duplicate reports nearby, and assigns a priority score before a human ever sees it.',
  },
  {
    n: '03',
    title: 'The right department acts on it',
    body: 'Complaints land in a prioritized queue for the correct department, with an estimated resolution time and a visible audit trail.',
  },
];

const features = [
  { title: 'Duplicate detection', body: 'Sentence-embedding similarity plus geo-proximity catches the same pothole reported five different ways.' },
  { title: 'Explainable priority scoring', body: 'Every score shows its reasoning — severity, duplicate count, category weight, and age — not a black box.' },
  { title: 'Hotspot mapping', body: 'Admins see complaint density by area and category, surfacing patterns no single report would show.' },
  { title: 'Resolution-time forecasting', body: 'ML-estimated ETAs per issue type and zone, so citizens know what to expect and departments know where they stand.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-paper">
      <SiteHeader />

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-6 pb-16 pt-16 md:pb-24 md:pt-24">
        <div className="grid items-center gap-12 md:grid-cols-5">
          <div className="md:col-span-3">
            <p className="text-sm font-semibold uppercase tracking-wide text-teal">Civic complaint &amp; decision support</p>
            <h1 className="mt-4 max-w-xl font-display text-4xl leading-[1.1] text-ink md:text-5xl">
              Every pothole, leak, and streetlight — read, scored, and routed before anyone picks up the phone.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-soft">
              CivicFix AI turns scattered citizen reports into a prioritized,
              department-ready queue — using NLP to classify issues, catch
              duplicates, and estimate severity, so cities fix what matters
              first.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link to="/register"><Button variant="amber">Report an issue</Button></Link>
              <Link to="/login"><Button variant="outline">Department login</Button></Link>
            </div>
          </div>

          <div className="md:col-span-2">
            <div className="ticket-notch rounded-sm border border-line bg-paper-raised p-6 shadow-[0_1px_0_0_rgba(18,33,38,0.06)]">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate">Complaint #CF-10482</p>
              <h3 className="mt-2 font-display text-lg text-ink">Streetlight out — MG Road, Sector 4</h3>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-slate">Category</dt><dd className="font-medium text-ink">Streetlight</dd></div>
                <div className="flex justify-between"><dt className="text-slate">Severity</dt><dd className="font-medium text-brick">High</dd></div>
                <div className="flex justify-between"><dt className="text-slate">Priority score</dt><dd className="font-medium text-ink">87 / 100</dd></div>
                <div className="flex justify-between"><dt className="text-slate">Routed to</dt><dd className="font-medium text-ink">Electrical Dept.</dd></div>
                <div className="flex justify-between"><dt className="text-slate">Est. resolution</dt><dd className="font-medium text-teal">2 days</dd></div>
              </dl>
            </div>
          </div>
        </div>

        {/* Stat strip */}
        <div className="ledger-rule mt-16 grid grid-cols-1 gap-8 pt-8 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label}>
              <p className="font-display text-3xl text-ink">{s.value}</p>
              <p className="mt-1 text-sm text-slate">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="bg-paper-raised py-20">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="font-display text-3xl text-ink">How a report moves through the system</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.n} className="border-l-2 border-amber pl-5">
                <span className="font-display text-sm text-amber">{step.n}</span>
                <h3 className="mt-2 font-display text-xl text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="impact" className="mx-auto max-w-6xl px-6 py-20">
        <h2 className="font-display text-3xl text-ink">What the system actually does</h2>
        <div className="ledger-rule mt-10">
          {features.map((f) => (
            <div key={f.title} className="ledger-rule flex flex-col gap-1 py-6 first:border-t-0 sm:flex-row sm:gap-8">
              <h3 className="font-display text-lg text-ink sm:w-64 sm:shrink-0">{f.title}</h3>
              <p className="text-sm leading-relaxed text-ink-soft">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-6 pb-20">
        <div className="rounded-sm bg-teal px-8 py-12 text-paper md:px-12">
          <h2 className="max-w-lg font-display text-3xl">See something broken in your neighborhood?</h2>
          <p className="mt-3 max-w-md text-sm text-paper/80">
            Filing takes under a minute, and you can track exactly where your report stands.
          </p>
          <Link to="/register" className="mt-6 inline-block">
            <Button variant="amber">Report an issue</Button>
          </Link>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
