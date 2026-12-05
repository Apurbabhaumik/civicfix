export default function SiteFooter() {
  return (
    <footer className="ledger-rule mt-24 bg-ink text-paper/80">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-amber font-display text-sm text-ink">C</span>
              <span className="font-display text-base text-paper">CivicFix AI</span>
            </div>
            <p className="mt-3 max-w-sm text-sm text-paper/60">
              A civic complaint and decision-support platform helping city
              departments resolve potholes, garbage, water leakage, and
              streetlight issues faster — with data, not guesswork.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-paper">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm text-paper/60">
              <li><a href="/#how-it-works" className="hover:text-paper">How it works</a></li>
              <li><a href="/report" className="hover:text-paper">Report an issue</a></li>
              <li><a href="/login" className="hover:text-paper">Department login</a></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-paper">Aligned with</h3>
            <ul className="mt-3 space-y-2 text-sm text-paper/60">
              <li>SDG 6 — Clean Water &amp; Sanitation</li>
              <li>SDG 9 — Industry, Innovation &amp; Infrastructure</li>
              <li>SDG 11 — Sustainable Cities &amp; Communities</li>
              <li>SDG 16 — Peace, Justice &amp; Strong Institutions</li>
            </ul>
          </div>
        </div>

        <div className="ledger-rule mt-10 flex flex-col gap-2 border-paper/10 pt-6 text-xs text-paper/50 sm:flex-row sm:justify-between">
          <span>Capstone project — CivicFix AI, {new Date().getFullYear()}</span>
          <span>Built with the MERN stack</span>
        </div>
      </div>
    </footer>
  );
}
