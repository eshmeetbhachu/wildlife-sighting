import hmac
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request
from pydantic import BaseModel, Field

from app.images import ImageError, download_image

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s %(levelname)s %(message)s",
)
log = logging.getLogger("ml")
# httpx logs every image download, the request line below is enough
logging.getLogger("httpx").setLevel(logging.WARNING)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # imported here so the slow model load only happens when the server really starts
    from app.classifier import SpeciesClassifier

    app.state.classifier = SpeciesClassifier()

    # the "is this wildlife" check needs a second model (~600 MB ram), so it can be turned off
    app.state.wildlife_check = None
    if os.environ.get("WILDLIFE_CHECK", "on") != "off":
        from app.wildlife_check import WildlifeCheck

        app.state.wildlife_check = WildlifeCheck()

    log.info("models loaded")
    yield


app = FastAPI(title="Wildlife ML service", lifespan=lifespan)


# one log line per request, tagged with the id the api sends (job-<id>) so both logs line up
@app.middleware("http")
async def log_requests(request: Request, call_next):
    request_id = request.headers.get("x-request-id") or uuid.uuid4().hex
    started = time.perf_counter()

    response = await call_next(request)

    if request.url.path != "/health":
        took = (time.perf_counter() - started) * 1000
        log.info(
            "%s %s %s %.0fms id=%s",
            request.method,
            request.url.path,
            response.status_code,
            took,
            request_id,
        )

    response.headers["X-Request-Id"] = request_id
    return response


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


class NotWildlife(BaseModel):
    reason: str
    confidence: float


class PredictResponse(BaseModel):
    model: str
    suggestions: list[Suggestion]
    # set when the photo very likely shows no animal, so the api can flag it for review
    not_wildlife: NotWildlife | None = None


@app.get("/health")
def health(request: Request):
    return {"status": "ok", "model_loaded": hasattr(request.app.state, "classifier")}


def check_api_key(request: Request):
    # when ML_API_KEY is set (it is on the public hugging face space), only the api can call /predict
    expected = os.environ.get("ML_API_KEY")
    given = request.headers.get("authorization", "")

    if expected and not hmac.compare_digest(given, f"Bearer {expected}"):
        raise HTTPException(status_code=401, detail="Missing or wrong API key")


# a plain def (not async) so fastapi runs the cpu-heavy model in a worker thread
@app.post(
    "/predict", response_model=PredictResponse, dependencies=[Depends(check_api_key)]
)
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

    wildlife_check = getattr(request.app.state, "wildlife_check", None)
    flag = wildlife_check.check(image) if wildlife_check else None

    return PredictResponse(
        model=classifier.name,
        suggestions=[Suggestion(species_id=i, confidence=c) for i, c in results],
        not_wildlife=NotWildlife(reason=flag[0], confidence=flag[1]) if flag else None,
    )
