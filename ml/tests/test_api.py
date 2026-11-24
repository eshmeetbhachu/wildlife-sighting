import pytest
from fastapi.testclient import TestClient
from PIL import Image

from app import main
from app.images import ImageError, check_image_url


class FakeClassifier:
    """Stands in for the real model so tests run in milliseconds and need no download."""

    name = "fake"

    def predict(self, image, species, top_k):
        return [(s.id, 0.5) for s in species[:top_k]]


@pytest.fixture
def client(monkeypatch):
    # no "with" block, so the lifespan (real model load) never runs
    test_client = TestClient(main.app)
    main.app.state.classifier = FakeClassifier()
    main.app.state.wildlife_check = None
    monkeypatch.setattr(main, "download_image", lambda url: Image.new("RGB", (8, 8)))
    return test_client


SPECIES = [
    {"id": 1, "scientific_name": "Passer domesticus", "common_name": "House Sparrow"},
    {"id": 2, "scientific_name": "Acridotheres tristis", "common_name": "Common Myna"},
]


def test_predict_returns_suggestions(client):
    res = client.post(
        "/predict",
        json={
            "image_url": "https://res.cloudinary.com/x.jpg",
            "species": SPECIES,
            "top_k": 1,
        },
    )

    assert res.status_code == 200
    assert res.json() == {
        "model": "fake",
        "suggestions": [{"species_id": 1, "confidence": 0.5}],
        "not_wildlife": None,
    }


class FakeCheck:
    def check(self, image):
        return ("a screenshot", 0.97)


def test_predict_flags_photos_without_wildlife(client):
    main.app.state.wildlife_check = FakeCheck()

    res = client.post(
        "/predict",
        json={"image_url": "https://res.cloudinary.com/x.jpg", "species": SPECIES},
    )

    assert res.status_code == 200
    assert res.json()["not_wildlife"] == {"reason": "a screenshot", "confidence": 0.97}


def test_predict_needs_species(client):
    res = client.post(
        "/predict",
        json={"image_url": "https://res.cloudinary.com/x.jpg", "species": []},
    )
    assert res.status_code == 422


@pytest.mark.parametrize(
    "url",
    [
        "http://res.cloudinary.com/x.jpg",
        "https://evil.example.com/x.jpg",
        "https://169.254.169.254/latest/meta-data",
        "file:///etc/passwd",
    ],
)
def test_only_https_cloudinary_urls_are_allowed(url):
    with pytest.raises(ImageError):
        check_image_url(url)


def test_cloudinary_url_is_allowed():
    check_image_url("https://res.cloudinary.com/demo/image/upload/sample.jpg")


def test_predict_needs_the_api_key_when_one_is_set(client, monkeypatch):
    monkeypatch.setenv("ML_API_KEY", "secret")
    body = {"image_url": "https://res.cloudinary.com/x.jpg", "species": SPECIES}

    assert client.post("/predict", json=body).status_code == 401
    wrong = {"Authorization": "Bearer nope"}
    assert client.post("/predict", json=body, headers=wrong).status_code == 401
    right = {"Authorization": "Bearer secret"}
    assert client.post("/predict", json=body, headers=right).status_code == 200
