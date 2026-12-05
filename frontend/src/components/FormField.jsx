export default function FormField({ label, error, children }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-ink-soft">{label}</span>
      {children}
      {error && <span className="mt-1 block text-sm text-brick">{error}</span>}
    </label>
  );
}

export const inputClasses =
  'w-full rounded-sm border border-line bg-paper-raised px-3.5 py-2.5 text-ink placeholder:text-slate/60 ' +
  'focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20 transition-colors';
