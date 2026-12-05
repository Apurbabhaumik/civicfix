import { Link } from 'react-router-dom';

export default function AuthLayout({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen bg-paper">
      <div className="mx-auto flex w-full max-w-md flex-col justify-center px-6 py-16">
        <Link to="/" className="mb-10 flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-teal font-display text-base text-paper">C</span>
          <span className="font-display text-lg tracking-tight text-ink">CivicFix AI</span>
        </Link>

        {eyebrow && <p className="text-sm font-semibold uppercase tracking-wide text-teal">{eyebrow}</p>}
        <h1 className="mt-2 font-display text-2xl text-ink">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-ink-soft">{subtitle}</p>}

        <div className="mt-8">{children}</div>

        {footer && <div className="mt-6 text-sm text-ink-soft">{footer}</div>}
      </div>
    </div>
  );
}
