# CivicFix AI — Model & Data Card

## Dataset

- **Source**: Synthetically generated (`data/generate_dataset.py`), template-based,
  with Indian civic-context place names and road-naming conventions.
- **Why synthetic**: No single public dataset matches this project's exact
  label set (pothole/garbage/water_leakage/streetlight/other), free-text
  style, and locale. This sandboxed build environment also has no network
  access to open-data portals (only package registries). See the docstring
  at the top of `generate_dataset.py` for the full reasoning.
- **Size**: 630 rows after generation (125-ish per category, balanced).
- **Splits**: 80/20 train/test, stratified by label, `random_state=42`.
- **Noise injected deliberately** (so the task isn't trivially easy):
  - ~10% of severity labels are nudged to an adjacent level, simulating
    human-annotator disagreement on borderline urgency.
  - ~12% of samples get a crude typo (adjacent-letter swap in one word).
  - A small set of genuinely cross-category "ambiguous" examples (e.g. a
    pothole caused by a water leak) are included so category classification
    isn't perfectly separable either, in principle — in practice it still
    comes out at ~100% because civic complaint text very reliably contains
    strong keyword cues (see Results below for why that's expected, not
    suspicious).

### Known limitations
- Template-generated text under-represents real spelling variety and
  Hindi/English code-mixing a live Indian city deployment would see.
- Severity "ground truth" is itself a keyword-driven heuristic at generation
  time, not human-annotated — treat the severity model as "learns the same
  urgency cues a human skimming for priority would use," not a validated
  clinical/safety severity scale.
- Class balance is artificially even; real complaint volume is not (garbage
  and pothole reports usually dominate real 311-style systems).
- **Before any real deployment**: retrain both models on real logged
  complaints once enough volume exists — the pipeline (`train.py`) is
  written so that's a drop-in CSV swap, no code changes needed.

## Models

| Task | Approach | Why |
|---|---|---|
| Category classification | TF-IDF (1-2 grams) + Logistic Regression | Fully explainable, no GPU/internet needed, right-sized for ~600 rows (a transformer would overfit) |
| Severity classification | Same pipeline, with category folded into the text as a feature | Keeps one simple, consistent architecture instead of a second input branch |
| Duplicate detection | Per-request TF-IDF + cosine similarity (not the trained classifiers) | Similarity between two free-text reports is a different task from classification into a fixed label set |

## Results (test set, 20% holdout)

Regenerate with `python train.py` — this is the actual output from this run,
also saved machine-readably in `models/metrics.json`:

**Category classifier** — accuracy: **1.00**, macro F1: **1.00**
(All 5 classes: garbage, other, pothole, streetlight, water_leakage)

This near-perfect score is expected, not a red flag: civic complaint
category is overwhelmingly signaled by the presence of a handful of
keywords (“pothole”, “garbage”, “leak”, “streetlight”), so a linear
bag-of-words model separates these classes almost perfectly even with
noise injected. Be ready to explain this reasoning directly if asked in
viva — don't present it as if the model is doing something more
sophisticated than keyword-level discrimination.

**Severity classifier** — accuracy: **0.92**, macro F1: **0.92**

| class | precision | recall | f1 |
|---|---|---|---|
| high | 0.95 | 1.00 | 0.98 |
| low | 0.95 | 0.86 | 0.90 |
| medium | 0.87 | 0.91 | 0.89 |

Severity is a genuinely harder task than category — it depends on subtler
phrasing cues ("slightly" vs. "urgently", "for days" vs. "just noticed"),
and the deliberately injected label noise (~10%) caps how high accuracy can
honestly go. A lower, more defensible number here (vs. category's ~100%) is
the expected and correct outcome, and is worth stating plainly if asked why
the two models don't score the same.

## Explainability

Every priority score the system produces shows its contributing components
(severity weight, duplicate-pressure weight, category weight, age weight) —
see `backend/src/utils/priorityScore.js`. The scoring formula itself is a
transparent weighted sum, not a second black-box model, specifically so it
can be defended line-by-line in a viva.
