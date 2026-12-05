const STAGES = ['submitted', 'classified', 'assigned', 'in_progress', 'resolved'];
const LABELS = {
  submitted: 'Submitted',
  classified: 'Classified',
  assigned: 'Assigned',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

export default function StatusTimeline({ timeline = [], currentStatus }) {
  const reachedIndex = STAGES.indexOf(currentStatus);
  const timelineByStatus = Object.fromEntries(timeline.map((t) => [t.status, t.at]));

  return (
    <ol className="flex flex-col gap-0 sm:flex-row sm:items-start">
      {STAGES.map((stage, i) => {
        const reached = i <= reachedIndex;
        const at = timelineByStatus[stage];
        return (
          <li key={stage} className="flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:text-center">
            <div className="flex flex-col items-center sm:w-full">
              <div className="flex w-full items-center sm:flex-row">
                {i > 0 && <span className={`hidden h-px flex-1 sm:block ${reached ? 'bg-teal' : 'bg-line'}`} />}
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
                    reached ? 'border-teal bg-teal text-paper' : 'border-line bg-paper text-slate'
                  }`}
                >
                  {reached ? '✓' : i + 1}
                </span>
                {i < STAGES.length - 1 && <span className={`hidden h-px flex-1 sm:block ${i < reachedIndex ? 'bg-teal' : 'bg-line'}`} />}
              </div>
              <p className={`mt-2 text-xs font-semibold ${reached ? 'text-ink' : 'text-slate'}`}>{LABELS[stage]}</p>
              {at && <p className="text-[11px] text-slate">{new Date(at).toLocaleDateString()}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
