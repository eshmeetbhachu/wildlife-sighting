from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from app.images import ImageError, download_image


@asynccontextmanager
async def lifespan(app: FastAPI):
    # imported here so the slow model load only happens when the server really starts
    from app.classifier import SpeciesClassifier

    app.state.classifier = SpeciesClassifier()
    yield


app = FastAPI(title="Wildlife ML service", lifespan=lifespan)


class SpeciesIn(BaseModel):
    id: int
    scientific_name: str = Field(min_length=1, max_length=200)
    common_name: str = Field(min_length=1, max_length=200)


class PredictRequest(BaseModel):
    image_url: str = Field(max_length=2000)
    species: list[SpeciesIn] = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=3, ge=1, le=10)


class Suggestion(BaseModel):
    species_id: int
    confidence: float


class PredictResponse(BaseModel):
    model: str
    suggestions: list[Suggestion]


@app.get("/health")
def health(request: Request):
    return {"status": "ok", "model_loaded": hasattr(request.app.state, "classifier")}


# a plain def (not async) so fastapi runs the cpu-heavy model in a worker thread
@app.post("/predict", response_model=PredictResponse)
def predict(body: PredictRequest, request: Request):
    from app.classifier import SpeciesLabel

    classifier = request.app.state.classifier

    try:
        image = download_image(body.image_url)
    except ImageError as err:
        raise HTTPException(status_code=422, detail=str(err)) from err

    labels = [
        SpeciesLabel(s.id, s.scientific_name, s.common_name) for s in body.species
    ]
    results = classifier.predict(image, labels, body.top_k)

    return PredictResponse(
        model=classifier.name,
        suggestions=[Suggestion(species_id=i, confidence=c) for i, c in results],
    )
