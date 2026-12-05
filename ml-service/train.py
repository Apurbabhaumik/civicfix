"""
Trains the two classifiers used by the ML service:
  1. Category classifier:  text -> {pothole, garbage, water_leakage, streetlight, other}
  2. Severity classifier:  text + category -> {low, medium, high}

WHY TF-IDF + Logistic Regression (not a transformer): this is a
deliberate, defensible choice for a capstone, not a fallback born of
convenience alone:
  - Fully explainable: you can show an evaluator the actual top weighted
    words per class (see explain_model.py), which a transformer's
    attention weights don't give you as cleanly.
  - No internet / GPU / large model download required — this sandboxed
    build environment and most examiner laptops can run this instantly.
  - At this dataset size (~600 rows), a transformer would almost certainly
    overfit; TF-IDF + linear classifiers are the textbook-correct choice
    for small, templated text corpora like this one.
  - It's easy to retrain on real logged complaints later by just swapping
    the CSV — same pipeline, no architecture change.

Run with: python train.py
Outputs: models/category_model.joblib, models/severity_model.joblib,
         models/metrics.json (for the README / viva)
"""

import json
import os
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline
from sklearn.metrics import classification_report, confusion_matrix
import joblib

BASE_DIR = os.path.dirname(__file__)
DATA_PATH = os.path.join(BASE_DIR, "data", "complaints_dataset.csv")
MODELS_DIR = os.path.join(BASE_DIR, "models")
os.makedirs(MODELS_DIR, exist_ok=True)


def build_pipeline():
    return Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, max_features=3000, stop_words="english")),
        ("clf", LogisticRegression(max_iter=1000, C=5.0)),
    ])


def train_category_model(df):
    X_train, X_test, y_train, y_test = train_test_split(
        df["text"], df["category"], test_size=0.2, random_state=42, stratify=df["category"]
    )
    pipeline = build_pipeline()
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    report = classification_report(y_test, y_pred, output_dict=True)
    print("\n=== Category classifier ===")
    print(classification_report(y_test, y_pred))
    print("Confusion matrix (rows=true, cols=pred):")
    labels = sorted(df["category"].unique())
    print("Labels:", labels)
    print(confusion_matrix(y_test, y_pred, labels=labels))

    joblib.dump(pipeline, os.path.join(MODELS_DIR, "category_model.joblib"))
    return report, labels, confusion_matrix(y_test, y_pred, labels=labels).tolist()


def train_severity_model(df):
    # Severity depends on both text and category, so we fold category into
    # the text features as a cheap, explainable way to give the linear
    # model that signal without a second input branch.
    df = df.copy()
    df["text_with_category"] = df["category"] + " :: " + df["text"]

    X_train, X_test, y_train, y_test = train_test_split(
        df["text_with_category"], df["severity"], test_size=0.2, random_state=42, stratify=df["severity"]
    )
    pipeline = build_pipeline()
    pipeline.fit(X_train, y_train)
    y_pred = pipeline.predict(X_test)

    report = classification_report(y_test, y_pred, output_dict=True)
    print("\n=== Severity classifier ===")
    print(classification_report(y_test, y_pred))
    labels = sorted(df["severity"].unique())
    print("Confusion matrix (rows=true, cols=pred):")
    print("Labels:", labels)
    print(confusion_matrix(y_test, y_pred, labels=labels))

    joblib.dump(pipeline, os.path.join(MODELS_DIR, "severity_model.joblib"))
    return report, labels, confusion_matrix(y_test, y_pred, labels=labels).tolist()


if __name__ == "__main__":
    if not os.path.exists(DATA_PATH):
        raise SystemExit("Dataset not found. Run `python data/generate_dataset.py` first.")

    df = pd.read_csv(DATA_PATH)
    print(f"Loaded {len(df)} rows from {DATA_PATH}")

    cat_report, cat_labels, cat_cm = train_category_model(df)
    sev_report, sev_labels, sev_cm = train_severity_model(df)

    metrics = {
        "category_model": {
            "accuracy": cat_report["accuracy"],
            "macro_f1": cat_report["macro avg"]["f1-score"],
            "per_class": {k: v for k, v in cat_report.items() if k in cat_labels},
            "labels": cat_labels,
            "confusion_matrix": cat_cm,
        },
        "severity_model": {
            "accuracy": sev_report["accuracy"],
            "macro_f1": sev_report["macro avg"]["f1-score"],
            "per_class": {k: v for k, v in sev_report.items() if k in sev_labels},
            "labels": sev_labels,
            "confusion_matrix": sev_cm,
        },
    }
    with open(os.path.join(MODELS_DIR, "metrics.json"), "w") as f:
        json.dump(metrics, f, indent=2)

    print(f"\nModels + metrics saved to {MODELS_DIR}/")
