const { computePriorityScore, estimateResolutionDays } = require('../src/utils/priorityScore');

describe('computePriorityScore', () => {
  it('scores a high-severity, high-duplicate, high-priority-category complaint near the top', () => {
    const { score } = computePriorityScore({
      severity: 'high',
      duplicateCount: 8,
      category: 'water_leakage',
      ageDays: 14,
    });
    expect(score).toBeGreaterThan(90);
    expect(score).toBeLessThanOrEqual(100);
  });

  it('scores a low-severity, no-duplicate, low-priority-category fresh complaint near the bottom', () => {
    const { score } = computePriorityScore({
      severity: 'low',
      duplicateCount: 0,
      category: 'other',
      ageDays: 0,
    });
    expect(score).toBeLessThan(25);
  });

  it('increases score as duplicate count rises, with diminishing returns', () => {
    const base = computePriorityScore({ severity: 'medium', duplicateCount: 0, category: 'pothole', ageDays: 2 }).score;
    const oneDup = computePriorityScore({ severity: 'medium', duplicateCount: 1, category: 'pothole', ageDays: 2 }).score;
    const manyDup = computePriorityScore({ severity: 'medium', duplicateCount: 8, category: 'pothole', ageDays: 2 }).score;

    expect(oneDup).toBeGreaterThan(base);
    expect(manyDup).toBeGreaterThan(oneDup);
    // Diminishing returns: the jump from 0->1 duplicate should be smaller
    // than a naive linear model would predict relative to 1->8.
    const firstJump = oneDup - base;
    const laterJump = (manyDup - oneDup) / 7;
    expect(firstJump).toBeGreaterThan(laterJump);
  });

  it('increases score as a complaint ages, then plateaus after 14 days', () => {
    const fresh = computePriorityScore({ severity: 'medium', duplicateCount: 0, category: 'pothole', ageDays: 0 }).score;
    const twoWeeks = computePriorityScore({ severity: 'medium', duplicateCount: 0, category: 'pothole', ageDays: 14 }).score;
    const twoMonths = computePriorityScore({ severity: 'medium', duplicateCount: 0, category: 'pothole', ageDays: 60 }).score;

    expect(twoWeeks).toBeGreaterThan(fresh);
    expect(twoMonths).toBe(twoWeeks); // plateaued — age weight is clamped
  });

  it('returns a breakdown that sums to the total score', () => {
    const { score, breakdown } = computePriorityScore({
      severity: 'high',
      duplicateCount: 3,
      category: 'streetlight',
      ageDays: 10,
    });
    const sum = Object.values(breakdown).reduce((a, b) => a + b, 0);
    expect(Math.round(sum * 10) / 10).toBeCloseTo(score, 1);
  });
});

describe('estimateResolutionDays', () => {
  it('gives shorter ETAs to higher-priority scores', () => {
    expect(estimateResolutionDays(90)).toBeLessThan(estimateResolutionDays(50));
    expect(estimateResolutionDays(50)).toBeLessThan(estimateResolutionDays(20));
  });
});
