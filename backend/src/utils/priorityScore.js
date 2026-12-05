// Priority scoring: a weighted, fully transparent formula (not a black-box
// model) — exactly so it can be shown and justified in a viva. Score is
// 0-100; higher = more urgent.
//
//   priority = 40% severity + 25% duplicate pressure
//            + 20% category weight (SDG/safety relevance)
//            + 15% age of complaint (older = more overdue)

const CATEGORY_WEIGHTS = {
  water_leakage: 1.0, // SDG 6 — highest weight: health/sanitation risk
  pothole: 0.85, // safety risk (SDG 9/11)
  streetlight: 0.7, // safety at night
  garbage: 0.6, // sanitation, slower health impact
  other: 0.4,
};

const SEVERITY_SCORES = { high: 1.0, medium: 0.6, low: 0.3 };

function clamp01(n) {
  return Math.max(0, Math.min(1, n));
}

/**
 * @param {Object} input
 * @param {'low'|'medium'|'high'} input.severity
 * @param {number} input.duplicateCount - how many other reports matched this one
 * @param {string} input.category
 * @param {number} input.ageDays - days since the complaint was filed
 * @returns {{ score: number, breakdown: object }}
 */
function computePriorityScore({ severity, duplicateCount, category, ageDays }) {
  const severityWeight = SEVERITY_SCORES[severity] ?? 0.6;
  // Diminishing returns on duplicate count so 20 duplicates doesn't dwarf
  // everything else — logarithmic scaling capped at 1.
  const duplicateWeight = clamp01(Math.log2(1 + duplicateCount) / Math.log2(9)); // 8 duplicates -> 1.0
  const categoryWeight = CATEGORY_WEIGHTS[category] ?? 0.4;
  // Age pressure ramps up over 14 days, then plateaus — old complaints
  // shouldn't get buried, but a 90-day-old one isn't 6x more urgent than
  // a 15-day-old one.
  const ageWeight = clamp01(ageDays / 14);

  const score =
    severityWeight * 40 + duplicateWeight * 25 + categoryWeight * 20 + ageWeight * 15;

  return {
    score: Math.round(score * 10) / 10,
    breakdown: {
      severityWeight: Math.round(severityWeight * 40 * 10) / 10,
      duplicateWeight: Math.round(duplicateWeight * 25 * 10) / 10,
      categoryWeight: Math.round(categoryWeight * 20 * 10) / 10,
      ageWeight: Math.round(ageWeight * 15 * 10) / 10,
    },
  };
}

// Very simple ETA heuristic used until Step 3's real forecasting model:
// higher priority -> shorter estimated turnaround. Transparent on purpose.
function estimateResolutionDays(priorityScore) {
  if (priorityScore >= 80) return 2;
  if (priorityScore >= 60) return 4;
  if (priorityScore >= 40) return 7;
  return 12;
}

module.exports = { computePriorityScore, estimateResolutionDays, CATEGORY_WEIGHTS };
