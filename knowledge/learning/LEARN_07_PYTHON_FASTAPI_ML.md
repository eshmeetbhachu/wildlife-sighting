# Learn 07: Python, FastAPI, PyTorch, CLIP and BioCLIP

---

## 1. Python essentials used in `ml/`

| Feature                          | Example in repo                                                                                             | Notes                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Virtual env                      | `python -m venv .venv`, `.venv\Scripts\activate`                                                            | Isolates the dependencies per project                                                         |
| Pinned requirements              | `requirements.txt` with `==` versions, and `--extra-index-url` for CPU torch                                | Reproducible installs                                                                         |
| Type hints                       | `def predict(self, image: Image.Image, species: list[SpeciesLabel], top_k: int) -> list[tuple[int, float]]` | Like TS annotations, but **not enforced** at runtime (Pydantic enforces them at the API edge) |
| `X \| None`                      | `NotWildlife \| None`                                                                                       | Union syntax (3.10+)                                                                          |
| `@dataclass(frozen=True)`        | `SpeciesLabel`                                                                                              | An auto `__init__`; immutable                                                                 |
| Classes, `self`, `__init__`      | `SpeciesClassifier`, `WildlifeCheck`                                                                        |                                                                                               |
| Context managers `with`          | `with torch.inference_mode():`, `with httpx.stream(...) as response:`, `with self._lock:`                   | Set up and tear down safely                                                                   |
| Exceptions, `raise ... from err` | `ImageError`                                                                                                | Keeps the original cause                                                                      |
| Comprehensions                   | `[SpeciesLabel(s.id, s.scientific_name, s.common_name) for s in body.species]`                              |                                                                                               |
| f-strings                        | `f"a photo of {s.common_name} ({s.scientific_name})"`                                                       |                                                                                               |
| `os.getenv` / `os.environ.get`   | `ALLOWED_IMAGE_HOSTS`, `WILDLIFE_CHECK`, `ML_API_KEY`                                                       | Configuration                                                                                 |
| `hashlib.sha1`, `json.dumps`     | Text-cache key                                                                                              |                                                                                               |
| `threading.Lock`                 | Guarding the cache                                                                                          | FastAPI runs sync endpoints in threads                                                        |
| `hmac.compare_digest`            | API key check                                                                                               | Constant-time comparison                                                                      |
| `logging`                        | `logging.basicConfig(...)`, `getLogger("httpx").setLevel(WARNING)`                                          |                                                                                               |
| Lazy imports inside functions    | `from app.classifier import SpeciesClassifier` inside `lifespan`                                            | Keeps `import app.main` fast for tests                                                        |
| Tooling                          | `ruff check` (lint), `ruff format` (formatter), `pytest`                                                    | One tool for lint and format                                                                  |

---

## 2. FastAPI

**What it is:** a Python web framework built on Starlette (ASGI) and **Pydantic** (validation). It reads your type hints to validate requests and generate OpenAPI docs (visit `/docs` when it's running).

| Concept                                                                 | In the repo                                                                                                                                   |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| App                                                                     | `app = FastAPI(title=..., lifespan=lifespan)`                                                                                                 |
| Path operation                                                          | `@app.get("/health")`, `@app.post("/predict", response_model=PredictResponse, dependencies=[Depends(check_api_key)])`                         |
| Request body model                                                      | `def predict(body: PredictRequest, request: Request)`. FastAPI parses the JSON into the Pydantic model, or returns **422** with details       |
| Pydantic `BaseModel` + `Field(min_length, max_length, ge, le, default)` | `SpeciesIn`, `PredictRequest` (`species` 1–2000 items, `top_k` 1–10)                                                                          |
| Response model                                                          | Filters and validates the output                                                                                                              |
| `HTTPException(status_code, detail)`                                    | 401 for a bad key, 422 for a bad image                                                                                                        |
| Dependencies `Depends(fn)`                                              | `check_api_key` runs before the endpoint; it can raise                                                                                        |
| Middleware `@app.middleware("http")`                                    | Request-id logging, timing, echoing `X-Request-Id`                                                                                            |
| Lifespan                                                                | `@asynccontextmanager async def lifespan(app): <startup>; yield; <shutdown>`. Models load once at startup                                     |
| `app.state`                                                             | Holds the model objects                                                                                                                       |
| **sync vs async endpoints**                                             | `def predict` (sync) runs in a **thread pool**, which is right for CPU-bound PyTorch. `async def` would block the event loop during inference |
| TestClient                                                              | `TestClient(main.app)`. Without `with`, the lifespan doesn't run, so tests inject a fake model                                                |

Run it with: `uvicorn app.main:app --port 8000` (`--reload` for development).

---

## 3. PyTorch basics needed for inference

- **Tensors:** n-dimensional arrays (like NumPy) that can run on CPU or GPU. Everything here runs on the **CPU**.
- **Models (`nn.Module`):**
  - `model.eval()` switches off training behaviour (dropout, batch-norm updates).
  - `torch.inference_mode()` turns off autograd tracking. It's faster and uses less memory than `no_grad`, and it's the right choice for pure inference.
- **The shapes in this code:**
  - `preprocess(image)` gives a tensor of shape `[3, 224, 224]` (channels, height, width).
  - `.unsqueeze(0)` gives `[1, 3, 224, 224]`, a batch of one.
  - `encode_image(pixels)` gives `[1, D]` (D = 512 for ViT-B-32/BioCLIP).
  - `encode_text(tokens)` gives `[N, D]` for N prompts.
  - `image_features @ text_features.T` gives `[1, N]` similarity scores.
- **Normalisation:** `x / x.norm(dim=-1, keepdim=True)` makes each vector unit length, so the dot product equals the cosine similarity.
- **`softmax(dim=-1)`** turns the scores into probabilities that sum to 1. **`topk(k)`** gives the k largest values and their indices.
- **CPU vs CUDA wheels:** the default Linux `torch` wheel bundles CUDA libraries (GBs). The CPU index `https://download.pytorch.org/whl/cpu` is much smaller.

---

## 4. CLIP and BioCLIP

### 4.1 CLIP (Contrastive Language-Image Pretraining)

- **What it is:** two encoders (an image transformer and a text transformer) trained on hundreds of millions of image–caption pairs, so that matching pairs have similar vectors (a **contrastive loss**).
- **Zero-shot classification:** write a caption for every class, encode them all, and pick the caption closest to the image. You never train on your classes.
- **`logit_scale`:** a learned temperature (exp ≈ 100) that sharpens the softmax. This is why the confidences are often extreme: **over-confident, so treat them as a ranking**.
- **Weights:** LAION-2B (`laion2b_s34b_b79k`) is an open re-training of CLIP ViT-B-32 on the LAION-2B dataset.

### 4.2 BioCLIP

- **What it is:** CLIP fine-tuned by the Imageomics Institute on **TreeOfLife-10M** (about 10 million organism images, labelled with taxonomy and common names).
- **What it does well:** fine-grained species. It responds well to prompts that combine the common name and the scientific name.
- **Loading it:** `open_clip.create_model_and_transforms("hf-hub:imageomics/bioclip")` downloads it from the Hugging Face Hub (about 600 MB).
- **Its weakness, which matters here:** it only knows the "tree of life". Prompts like "a screenshot" aren't meaningful to it, which is why the wildlife check uses general CLIP.

### 4.3 open_clip

The library that loads both models with the same API:

- `create_model_and_transforms(name, pretrained=...)` returns `(model, train_preprocess, val_preprocess)`.
- `get_tokenizer(name)`.
- `model.encode_image`, `model.encode_text`, `model.logit_scale`.

### 4.4 Choices in this project's code

- **Prompt template:** `"a photo of {common} ({scientific})"`.
- **Cached text embeddings** for the 349 species, so each request only runs the image encoder (0.14 s on the i5-12500H).
- **Top 3** returned, rounded to 4 decimals.
- **The wildlife check:** sum the probability mass over 10 "not wildlife" prompts against 7 wildlife prompts, flag at ≥ 0.9, and report the argmax reason.

### 4.5 Evaluating a classifier (what was done)

- **Top-1 and top-3 accuracy** on held-out real photos (75 iNaturalist field photos):
  - 83 species: 92% / 95%
  - 349 species: 81% / 91%

  More classes means more confusable look-alikes.

- **False-positive rate of the flag** on real wildlife photos: 1 in 60.
- **In production**, accuracy would come from the community: `/api/stats/model` compares the model's top guess with verified IDs.

---

## 5. Security in the ML service

- **SSRF allowlist:** https only, host `res.cloudinary.com`, no redirects, 15 MB streaming cap.
- **API key:** Bearer token compared with `hmac.compare_digest`.
- **Pydantic limits** on list sizes and string lengths.
- **Runs as non-root user 1000** in Docker.

---

## 6. Exercises

1. Load BioCLIP in a Python REPL. Encode "a photo of House Sparrow (Passer domesticus)" and print the shape.
2. Classify one image against 5 species by hand (normalise, matmul, softmax, topk).
3. Change the prompt template (drop the scientific name) and measure the accuracy on 10 photos.
4. Write a FastAPI endpoint with a Pydantic body, a dependency that checks a header, and a TestClient test that swaps in a fake model.
5. Time `encode_image` vs `encode_text` for 349 prompts, to see why the text cache matters.
6. Build the Docker image and run `docker stats` to watch the RAM.
