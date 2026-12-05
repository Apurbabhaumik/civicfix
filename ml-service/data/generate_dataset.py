"""
Generates a synthetic civic-complaint dataset for training the category and
severity classifiers.

WHY SYNTHETIC: This project targets Indian civic-context complaints (potholes,
garbage, water leakage, streetlights) in free-text form. No single public
dataset matches that exact label set, language style, and locale, and this
sandboxed build environment has no network access to download one (only
PyPI/npm package registries are reachable, not open-data portals). Rather than
force-fit an unrelated public dataset (e.g. NYC 311, which uses different
categories and US locations), we generate a template-based synthetic corpus
with deliberate lexical variety, severity cues, and Indian place/road-naming
conventions, and we document that choice and its limitations plainly here and
in README/MODEL_CARD.md.

LIMITATIONS (be ready to state these in viva):
  - Vocabulary is template-generated, not scraped from real citizen reports,
    so it under-represents real-world spelling errors, code-mixing
    (Hindi/English), and regional phrasing variety.
  - Severity labels are assigned from keyword cues at generation time, which
    means the "ground truth" is itself a heuristic, not human-annotated. The
    severity model should be read as "learns the same cues a human skimming
    for urgency would use," not as a clinically validated severity scale.
  - Class balance is deliberately even across categories; real-world
    complaint volume is not (e.g. garbage/pothole complaints usually dominate
    real 311-style systems). A production system should retrain on logged
    real complaints once enough volume exists (see README's note on this).
"""

import csv
import random
import os

random.seed(42)  # reproducible dataset across runs

LOCATIONS = [
    "MG Road", "Sector 4", "near the market", "Model Town", "Ranjit Avenue",
    "the bus stand", "Green Park colony", "the railway crossing", "Civil Lines",
    "the school gate", "the main chowk", "Lajpat Nagar", "the housing society",
    "near the temple", "the flyover", "Industrial Area Phase 2",
]

INTENSIFIERS_HIGH = ["urgently", "immediately", "for over two weeks", "for days now", "badly", "severely"]
INTENSIFIERS_LOW = ["slightly", "a little", "minor", "small"]

TEMPLATES = {
    "pothole": {
        "high": [
            "Large, dangerous pothole {loc} causing accidents, needs to be fixed {int}.",
            "Deep pothole has caused two bike accidents {loc}, extremely dangerous.",
            "Road has completely caved in {loc}, a crater has formed, traffic badly affected.",
        ],
        "medium": [
            "Pothole on the road {loc}, vehicles are struggling to pass.",
            "There is a growing pothole {loc} after the recent rains.",
        ],
        "low": [
            "A {int} pothole has appeared {loc}, not urgent but should be noted.",
            "Small crack forming into a pothole {loc}.",
        ],
    },
    "garbage": {
        "high": [
            "Garbage has been piling up {loc} {int}, terrible smell and health hazard.",
            "Overflowing dumpster {loc} attracting stray animals and insects, urgent cleanup needed.",
            "Trash has not been collected {loc} for weeks, spreading disease risk.",
        ],
        "medium": [
            "Garbage bin {loc} is full and needs to be emptied.",
            "Litter accumulating {loc}, needs regular cleanup.",
        ],
        "low": [
            "A {int} amount of litter near {loc}, could use a cleanup.",
            "Some scattered waste {loc}, not a big pile yet.",
        ],
    },
    "water_leakage": {
        "high": [
            "Major water pipe has burst {loc}, flooding the street {int}.",
            "Sewage is leaking into the drinking water line {loc}, serious health risk.",
            "Water has been gushing out of a broken pipe {loc} for days, wasting thousands of litres.",
        ],
        "medium": [
            "Water leakage from an underground pipe {loc}, creating a puddle.",
            "Drain is overflowing {loc} after every rain.",
        ],
        "low": [
            "A {int} water leak noticed near a pipe joint {loc}.",
            "Minor seepage from a tap connection {loc}.",
        ],
    },
    "streetlight": {
        "high": [
            "All streetlights {loc} have been out {int}, the area is completely dark and unsafe at night.",
            "Fallen streetlight pole {loc} lying on the footpath, urgent safety hazard.",
        ],
        "medium": [
            "Streetlight {loc} has stopped working, needs repair.",
            "Flickering streetlight {loc} needs maintenance.",
        ],
        "low": [
            "One streetlight {loc} is {int} dimmer than usual.",
            "A {int} flicker in the streetlight {loc}, still functional.",
        ],
    },
    "other": {
        "high": [
            "Illegal construction {loc} is blocking the public road entirely, residents cannot pass.",
            "Open electrical wiring exposed {loc}, extremely dangerous for pedestrians.",
            "Stray dog pack has become aggressive {loc}, attacked a resident.",
        ],
        "medium": [
            "Noise pollution from a loudspeaker {loc} late at night, disturbing residents.",
            "Illegal parking {loc} blocking half the road.",
        ],
        "low": [
            "A {int} issue with signage {loc}, could be updated when convenient.",
            "Park bench {loc} is {int} damaged.",
        ],
    },
}

FILLER_PHRASES = [
    " Please resolve this as soon as possible.",
    " This has been an ongoing issue in our area.",
    " Residents have complained about this multiple times.",
    " Kindly send someone to look into it.",
    " This needs attention from the concerned department.",
    "",  # no filler, most of the time
    "",
    "",
]

SEVERITY_ORDER = ["low", "medium", "high"]

def add_typo(text):
    """Randomly swaps two adjacent letters in one word — crude but realistic
    noise, since real citizen-submitted text is rarely typo-free."""
    words = text.split()
    if len(words) < 3:
        return text
    idx = random.randrange(len(words))
    w = list(words[idx])
    if len(w) > 3:
        i = random.randrange(len(w) - 1)
        w[i], w[i + 1] = w[i + 1], w[i]
    words[idx] = "".join(w)
    return " ".join(words)

def fill(template):
    loc = random.choice(LOCATIONS)
    intensifier = random.choice(INTENSIFIERS_HIGH if "{int}" in template and random.random() < 0.5 else INTENSIFIERS_LOW)
    text = template.format(loc=loc, int=intensifier)
    text += random.choice(FILLER_PHRASES)
    if random.random() < 0.12:
        text = add_typo(text)
    return text

def generate(n_per_category_severity=40):
    rows = []
    for category, by_severity in TEMPLATES.items():
        for severity, templates in by_severity.items():
            for _ in range(n_per_category_severity):
                text = fill(random.choice(templates))

                # Simulate real-world annotation noise: ~10% of the time, the
                # "true" severity label is nudged to an adjacent level, the
                # way two different human reviewers might disagree on
                # borderline urgency. This keeps the severity task honestly
                # hard instead of trivially separable.
                final_severity = severity
                if random.random() < 0.10:
                    idx = SEVERITY_ORDER.index(severity)
                    neighbor_idx = max(0, min(2, idx + random.choice([-1, 1])))
                    final_severity = SEVERITY_ORDER[neighbor_idx]

                rows.append({"text": text, "category": category, "severity": final_severity})

    # Cross-category ambiguous examples: genuinely hard cases where the
    # described issue plausibly spans two categories. A perfect classifier
    # on these isn't realistic or desirable to claim.
    ambiguous = [
        ("Broken drain cover on the road is both a pothole hazard and a water overflow risk.", "pothole", "medium"),
        ("Water leaking onto the road has created a large pothole-like crater.", "water_leakage", "high"),
        ("Garbage dumped near the broken streetlight makes the area unsafe at night.", "streetlight", "medium"),
        ("Overflowing drain near the garbage collection point is flooding the lane.", "garbage", "medium"),
        ("Damaged road near the water tank is collecting dirty standing water.", "pothole", "medium"),
    ]
    for text, category, severity in ambiguous:
        for _ in range(6):
            t = text
            if random.random() < 0.3:
                t += random.choice(FILLER_PHRASES)
            rows.append({"text": t, "category": category, "severity": severity})

    random.shuffle(rows)
    return rows

if __name__ == "__main__":
    rows = generate()
    out_path = os.path.join(os.path.dirname(__file__), "complaints_dataset.csv")
    with open(out_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["text", "category", "severity"])
        writer.writeheader()
        writer.writerows(rows)
    print(f"Generated {len(rows)} rows -> {out_path}")
    from collections import Counter
    print("Category distribution:", Counter(r["category"] for r in rows))
    print("Severity distribution:", Counter(r["severity"] for r in rows))
