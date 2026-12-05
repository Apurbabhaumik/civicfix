import pytest
from fastapi.testclient import TestClient
from app.main import app


@pytest.fixture(scope="module")
def client():
    # TestClient only runs startup/shutdown lifespan events (which is where
    # our models get loaded) when used as a context manager.
    with TestClient(app) as c:
        yield c


def test_health(client):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["models_loaded"] is True


def test_classify_pothole(client):
    res = client.post("/classify", json={"text": "A huge dangerous pothole has formed on the main road"})
    assert res.status_code == 200
    body = res.json()
    assert body["category"] == "pothole"
    assert 0 <= body["confidence"] <= 1


def test_classify_garbage(client):
    res = client.post("/classify", json={"text": "Garbage is overflowing and has not been collected in days"})
    assert res.json()["category"] == "garbage"


def test_classify_streetlight(client):
    res = client.post("/classify", json={"text": "The streetlight outside our building has been dark for two weeks"})
    assert res.json()["category"] == "streetlight"


def test_classify_water_leakage(client):
    res = client.post("/classify", json={"text": "A water pipe has burst and is flooding the street"})
    assert res.json()["category"] == "water_leakage"


def test_severity_high_for_urgent_language(client):
    res = client.post("/severity", json={
        "text": "Major pipe burst flooding the street urgently, immediate action needed",
        "category": "water_leakage",
    })
    assert res.json()["severity"] == "high"


def test_severity_low_for_minor_language(client):
    res = client.post("/severity", json={
        "text": "A small minor crack has appeared, not urgent at all",
        "category": "pothole",
    })
    assert res.json()["severity"] == "low"


def test_duplicate_check_flags_similar_text(client):
    res = client.post("/duplicate-check", json={
        "text": "Large dangerous pothole near the bus stop",
        "corpus": [
            {"id": "a", "text": "Large, dangerous pothole near the bus stop causing accidents"},
            {"id": "b", "text": "Garbage overflowing near the market, terrible smell"},
        ],
    })
    body = res.json()
    matches = {m["id"]: m["similarity"] for m in body["matches"]}
    assert matches["a"] > matches["b"]
    assert matches["a"] > 0.4


def test_duplicate_check_empty_corpus(client):
    res = client.post("/duplicate-check", json={"text": "Anything", "corpus": []})
    assert res.json()["matches"] == []


def test_classify_rejects_too_short_text(client):
    res = client.post("/classify", json={"text": "hi"})
    assert res.status_code == 422
