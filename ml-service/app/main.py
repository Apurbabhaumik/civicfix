"""
CivicFix AI — ML microservice.

Stateless by design: it never touches a database. The Node backend owns all
persistence and geospatial queries; this service only does text-in,
prediction-out. That separation is deliberate and worth stating in viva —
it's what makes this a real microservice rather than a second copy of the
backend's data layer.

Endpoints:
  POST /classify          {text} -> {category, confidence}
  POST /severity          {text, category} -> {severity, severityScore}
  POST /duplicate-check   {text, corpus: [{id, text}]} -> {matches: [{id, similarity}]}
  GET  /health
"""

import os
from contextlib import asynccontextmanager
import joblib
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "models")

# Models are loaded once at startup, not per-request — this is the kind of
# detail worth mentioning in viva as a basic production consideration.
_category_model = None
_severity_model = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _category_model, _severity_model
    cat_path = os.path.join(MODELS_DIR, "category_model.joblib")
    sev_path = os.path.join(MODELS_DIR, "severity_model.joblib")

    if not os.path.exists(cat_path) or not os.path.exists(sev_path):
        raise RuntimeError(
            "Model files not found. Run `python data/generate_dataset.py && python train.py` "
            "from ml-service/ before starting the server."
        )

    _category_model = joblib.load(cat_path)
    _severity_model = joblib.load(sev_path)
    print("[ml-service] Models loaded successfully.")
    yield
    # no teardown needed — models are just in-memory objects


app = FastAPI(title="CivicFix AI — ML Service", version="1.0.0", lifespan=lifespan)


class ClassifyRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=2000)


class ClassifyResponse(BaseModel):
    category: str
    confidence: float


class SeverityRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=2000)
    category: str = "other"


class SeverityResponse(BaseModel):
    severity: str
    severityScore: float


class CorpusItem(BaseModel):
    id: str
    text: str


class DuplicateCheckRequest(BaseModel):
    text: str
    corpus: list[CorpusItem] = []


class DuplicateMatch(BaseModel):
    id: str
    similarity: float


class DuplicateCheckResponse(BaseModel):
    matches: list[DuplicateMatch]


@app.get("/health")
def health():
    return {"status": "ok", "models_loaded": _category_model is not None}


@app.post("/classify", response_model=ClassifyResponse)
def classify(req: ClassifyRequest):
    if _category_model is None:
        raise HTTPException(503, "Model not loaded.")

    proba = _category_model.predict_proba([req.text])[0]
    classes = _category_model.classes_
    best_idx = proba.argmax()

    return ClassifyResponse(category=classes[best_idx], confidence=round(float(proba[best_idx]), 4))


@app.post("/severity", response_model=SeverityResponse)
def severity(req: SeverityRequest):
    if _severity_model is None:
        raise HTTPException(503, "Model not loaded.")

    # Mirrors the training-time feature engineering: category is folded into
    # the text as a prefix so the model can use it as a feature.
    combined = f"{req.category} :: {req.text}"
    proba = _severity_model.predict_proba([combined])[0]
    classes = _severity_model.classes_
    best_idx = proba.argmax()

    # severityScore: a single 0-1 "urgency" number derived from the
    # probability distribution, weighting high > medium > low, used by the
    # Node backend's priority-scoring formula.
    weight_map = {"low": 0.0, "medium": 0.5, "high": 1.0}
    score = sum(p * weight_map.get(c, 0.5) for c, p in zip(classes, proba))

    return SeverityResponse(severity=classes[best_idx], severityScore=round(float(score), 4))


@app.post("/duplicate-check", response_model=DuplicateCheckResponse)
def duplicate_check(req: DuplicateCheckRequest):
    if not req.corpus:
        return DuplicateCheckResponse(matches=[])

    # A fresh, lightweight TF-IDF fit over just {new text + corpus texts} for
    # this one request — intentionally NOT the trained category/severity
    # vectorizer, since duplicate detection is a different task (semantic
    # similarity between two free-text reports, not classification into a
    # fixed label set) and benefits from vocabulary specific to this batch.
    texts = [req.text] + [item.text for item in req.corpus]
    vectorizer = TfidfVectorizer(stop_words="english")
    try:
        tfidf = vectorizer.fit_transform(texts)
    except ValueError:
        # Happens if all texts are pure stopwords/too short to build a vocabulary.
        return DuplicateCheckResponse(matches=[])

    similarities = cosine_similarity(tfidf[0:1], tfidf[1:])[0]

    matches = [
        DuplicateMatch(id=item.id, similarity=round(float(sim), 4))
        for item, sim in zip(req.corpus, similarities)
    ]
    matches.sort(key=lambda m: m.similarity, reverse=True)

    return DuplicateCheckResponse(matches=matches)
