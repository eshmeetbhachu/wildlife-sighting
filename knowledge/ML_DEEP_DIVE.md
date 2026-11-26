# ML Deep Dive (`ml/`)

The Python service that suggests species from a photo and flags photos that show no wildlife.

**Status:**

- ✅ Works locally: run by hand, tested with pytest, and run as a Docker image.
- ❌ **Not deployed.** Hugging Face Docker Spaces need a PRO plan (found on 24 Nov 2026), so the user chose to launch without it.

---

## 1. What it does, in one picture

```
API worker ──POST /predict──► FastAPI (ml/app/main.py)
  { image_url (https://res.cloudinary.com/... 512px jpg),
    species: [{id, scientific_name, common_name} × 349],
    top_k: 3 }
  headers: Authorization: Bearer <ML_API_KEY> (if set), X-Request-Id: job-<id>
                                     │
             download_image() ── https only, host must be res.cloudinary.com, no redirects, ≤15 MB, PIL decode
                                     │
             SpeciesClassifier.predict() ── BioCLIP zero-shot over the 349 names → top 3 (id, confidence)
             WildlifeCheck.check()       ── CLIP ViT-B-32: is it a screenshot/food/selfie/...? (≥0.9 → flag)
                                     ▼
  { model: "bioclip", suggestions: [{species_id, confidence}×3], not_wildlife: {reason, confidence} | null }
```

**The service is stateless.** It never touches the database and keeps no state between requests, except for cached text embeddings. The API sends the species list every time. To change the species, you edit the seed and re-run it; the ML service needs no change.

---

## 2. Why these models (decisions)

| Option                                                         | Verdict                       | Reason                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **BioCLIP** (`hf-hub:imageomics/bioclip`)                      | ✅ chosen                     | Trained on the Tree of Life (millions of organism images with taxonomic labels). It is **zero-shot**: it compares the photo against any list of names you give it, so it chooses only from _our_ species and maps straight to our ids. No training, no label mapping. Runs on CPU. |
| Small ImageNet model (e.g. MobileNet)                          | ❌ rejected                   | Lighter, but it knows few Indian species and would need its labels mapped to our list                                                                                                                                                                                              |
| Training our own model                                         | ❌ never considered seriously | No GPU, no data, and "medium scale"                                                                                                                                                                                                                                                |
| BioCLIP for the wildlife check                                 | ❌ tried, failed              | It only knows organism names, so with "not wildlife" prompts it called a reindeer "people" and a dessert "a macaque"                                                                                                                                                               |
| **CLIP ViT-B-32 (`laion2b_s34b_b79k`)** for the wildlife check | ✅ chosen                     | A general image-text model that understands "a screenshot", "food" and "a selfie"                                                                                                                                                                                                  |
| A separate NSFW model                                          | ❌ rejected                   | About 350 MB more RAM; reports plus admin review cover that case at this scale                                                                                                                                                                                                     |
| GPU / cloud inference API                                      | ❌                            | No NVIDIA GPU; must be free                                                                                                                                                                                                                                                        |

---

## 3. How zero-shot CLIP classification works (as implemented)

CLIP-style models have **two encoders**:

- an **image encoder** (a Vision Transformer) that turns a photo into a vector
- a **text encoder** that turns a sentence into a vector in the _same_ space

They were trained so that a matching image and caption get vectors pointing the same way.

To classify:

1. **Build one text prompt per class.** Here that's `"a photo of {common_name} ({scientific_name})"`, e.g. "a photo of House Sparrow (Passer domesticus)".
2. **Encode all prompts** and **L2-normalise** them (divide by their length) so that a dot product equals cosine similarity.
3. **Encode the image** and normalise it.
4. **Logits** = `logit_scale.exp() * image_vec @ text_matrix.T`. `logit_scale` is a learned temperature, about 100.
5. **Softmax** over the classes gives a probability-like score that sums to 1 over _the given list_.
6. **Take the top-k.**

**Important property:** the scores are relative to the list you pass in. With 349 species instead of 83, there are more look-alikes, so top-1 accuracy dropped (see §6). The softmax is **over-confident**, often 99–100%. Treat it as a ranking, not a calibrated probability.

---

## 4. Code, file by file

### `app/classifier.py`: `SpeciesClassifier`

- `__init__`:
  - `open_clip.create_model_and_transforms(MODEL_NAME)` returns `(model, train_transform, preprocess)`. Only `preprocess` (resize, centre crop to 224, normalise) is kept.
  - `open_clip.get_tokenizer(MODEL_NAME)`.
  - `model.eval()` turns off dropout and other training behaviour.
  - It downloads about 600 MB the first time and caches it in `~/.cache/huggingface`.
- **Text-embedding cache:**
  - The key is `sha1(json.dumps([(id, scientific, common), ...]))`. A dict caches the normalised text features per list.
  - The cache is guarded by a `threading.Lock`, because FastAPI runs sync endpoints in a thread pool, so two requests can run at once.
  - It holds at most 4 entries and is cleared when full.
  - **Effect:** the 349 prompts are encoded once. After that, each request only encodes the image (about 0.14 s on the i5-12500H).
- `predict(image, species, top_k)`:
  - Runs inside **`torch.inference_mode()`**: no gradient tracking, faster and with less memory than `no_grad`.
  - `preprocess(image.convert('RGB')).unsqueeze(0)` builds a batch of 1.
  - It encodes, normalises, computes the logits and softmax, then calls `probabilities.topk(min(top_k, len(species)))`.
  - It returns `[(species_id, round(prob, 4)), ...]`.

### `app/wildlife_check.py`: `WildlifeCheck`

- **The model:** `ViT-B-32` with `pretrained='laion2b_s34b_b79k'` (LAION-2B weights).
- **7 wildlife prompts:**
  - "a photo of a wild animal"
  - "a photo of a bird"
  - "a blurry photo of a small bird in a tree": helps distant, bad phone shots
  - "a photo of an insect or spider"
  - "a photo of a reptile or amphibian"
  - "a photo of a mammal"
  - "a photo of a pet cat or dog": pets are animals, not abuse
- **10 "other" prompts**, each mapped to a short reason for moderators:
  - screenshot → "a screenshot"
  - page of text → "text"
  - selfie → "a person"
  - people → "people"
  - food → "food"
  - building/room → "a building or room"
  - car → "a vehicle"
  - logo/drawing → "a drawing or logo"
  - landscape with no animals → "a landscape with no animals"
  - flower/plant → "a plant"
- The text features are computed once in `__init__`.
- **`check(image)`:**
  1. Softmax over all 17 prompts.
  2. `other = probs[7:]`, and `confidence = other.sum()`.
  3. If confidence < **0.9** → `None` (looks like wildlife).
  4. Otherwise → `(reason of the argmax "other" prompt, confidence)`.
- **The threshold is high on purpose**, so a blurry real bird is almost never flagged. Flagging doesn't block the post anyway; it only sends the sighting to the admin queue.
- **Can be turned off** with `WILDLIFE_CHECK=off`, which saves about 600 MB of RAM.

### `app/images.py`

- `ALLOWED_HOSTS` comes from the `ALLOWED_IMAGE_HOSTS` env var (default `res.cloudinary.com`).
- **`check_image_url`:** the scheme must be `https` and the hostname must be in the allowlist. This is the **SSRF defence**: the service can't be made to fetch internal or other URLs.
- **`download_image`:**
  - `httpx.stream` with `timeout=10`, `follow_redirects=False` (a redirect could point to a forbidden host) and the User-Agent `wildlife-map-ml/1.0`.
  - It reads the body in chunks and aborts after 15 MB, so a huge file can't exhaust memory.
  - `Image.open(BytesIO)` then `.load()`: an unreadable file raises `ImageError`.

### `app/main.py`

- **Logging:**
  - `logging.basicConfig` level comes from `LOG_LEVEL`.
  - The httpx logger is set to WARNING. Its per-download lines were noisy, which led to the commit "quieted the per-download logs in the ml service".
- **`lifespan`** (an async context manager):
  - Loads the models **when the server starts**, not at import time. Tests never trigger it.
  - The import inside the function keeps `import app.main` light.
  - It stores the models on `app.state.classifier` and `app.state.wildlife_check`.
- **Request middleware:**
  - Reads or creates `x-request-id`, times the request and logs `METHOD path status ms id=...` (except `/health`).
  - Echoes `X-Request-Id` back.
- **Pydantic models:**
  - `SpeciesIn`: id; names 1–200 characters.
  - `PredictRequest`: `image_url` ≤ 2000 characters, `species` 1–2000 items, `top_k` 1–10 (default 3).
  - `Suggestion`, `NotWildlife`, `PredictResponse`.
- **`GET /health`** → `{status:'ok', model_loaded: bool}`.
- **`check_api_key` dependency:**
  - If `ML_API_KEY` is set, it requires `Authorization: Bearer <key>`, compared with `hmac.compare_digest` (constant time). Otherwise → 401.
  - It is attached with `dependencies=[Depends(check_api_key)]`.
- **`POST /predict`:**
  - Declared with a **plain `def`, not `async def`**, so FastAPI runs it in a worker thread. PyTorch inference is CPU-bound and would block the event loop.
  - An image error → **422**, which the API treats as unrecoverable and doesn't retry.

### `tests/test_api.py`: 9 tests ✅ (CI and local)

- **`FakeClassifier`** returns `(id, 0.5)` for the first k species.
- **The fixture:**
  - It creates `TestClient(main.app)` **without** a `with` block, so the lifespan (the real model load) never runs.
  - It sets `app.state.classifier` to the fake and `wildlife_check = None`.
  - It monkeypatches `main.download_image` to return a blank 8×8 image.
- **The tests:**
  - Predict returns suggestions.
  - The not-wildlife flag is passed through (using a fake check).
  - An empty species list → 422.
  - A parametrised set of disallowed URLs (http, other hosts, and so on) is rejected.
  - A Cloudinary URL is allowed.
  - The API key is required when one is set.
- **The CI requirements** (`requirements-ci.txt`) **leave out torch and open_clip** entirely, because the tests never load a model. This keeps CI fast.

### `Dockerfile`

- **Base:** `python:3.13-slim`.
- **Runs as user 1000** (`useradd --uid 1000 app`). Hugging Face Spaces run containers as uid 1000.
- **Env:** `HF_HOME=/home/app/.cache/huggingface` and `PYTHONUNBUFFERED=1`.
- **Install:** `pip install --user -r requirements.txt` uses the CPU torch index. The default Linux torch bundles CUDA and is several GB bigger.
- **Models baked in:** `RUN python -c "...SpeciesClassifier(); WildlifeCheck()"` downloads about 1.2 GB of weights **at build time**. A Space's disk is wiped on restart, so this way it starts fast and never re-downloads.
- **Port:** `EXPOSE 7860` (Hugging Face's default), started with `uvicorn app.main:app --host 0.0.0.0 --port 7860`.
- `.dockerignore` excludes `.venv`, caches and `tests`.
- **Tested locally ✅:**
  - About **1.5 GB of RAM** with both models.
  - A request without the key → 401.
  - A cat photo passed.
  - A dessert photo was flagged as "food".

### `README.md`

Hugging Face Space front-matter: `sdk: docker`, `app_port: 7860`, plus a short description.

---

## 5. How the API uses it

See BACKEND_DEEP_DIVE §8. In short:

1. `POST /api/suggestions` (with the upload signature checked again) queues a BullMQ job whose id is sha1(publicId).
2. The worker calls `/predict` with a 512 px JPEG Cloudinary URL. Results are kept in Redis for 1 hour.
3. The client polls every second for up to 30 s.
4. On post, `saveSuggestionsFor` stores the ranked suggestions in `ml_suggestions` and sets `photo_flag` if the photo was flagged.
5. The detail page shows "Model's guess: X (82%)". `/api/stats/model` compares the model's top guess with verified answers.

**The model never votes.** Its output is only a hint, kept in a separate table.

---

## 6. Measured results

| Test                                   | Setup                                                                   | Result                                                                                           |
| -------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Smoke test (Phase 4)                   | 8 Wikipedia photos (kingfisher, sparrow, peafowl, macaque…), 83 species | **8/8 correct**, ~**0.14 s** per photo on CPU; first start ~2 min (download), later starts ~15 s |
| HTTP test                              | Cloudinary's public demo image                                          | Top 3 in ~1 s including download; a disallowed host was refused                                  |
| Accuracy, 83 species                   | 75 real iNaturalist field photos                                        | **top-1 92%, top-3 95%**                                                                         |
| Accuracy, 349 species (current)        | same 75 photos                                                          | **top-1 81%, top-3 91%**                                                                         |
| Wildlife check                         | 60 real iNaturalist field photos                                        | 59 passed, **1 false flag** (a cobra photographed indoors)                                       |
| Wildlife check, non-wildlife           | screenshots, food and similar                                           | Caught most of them; the dessert was flagged as food                                             |
| BioCLIP as a wildlife check (rejected) |                                                                         | Reindeer → "people", dessert → "a macaque"                                                       |

**Caveats:**

- Phone photos are often blurry, distant or back-lit, so real-world accuracy will probably be lower.
- 75 photos is a small sample.
- The scores are over-confident.

---

## 7. Running it locally

```powershell
cd ml
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements-dev.txt     # first time: ~700 MB torch + deps
uvicorn app.main:app --port 8000        # first start downloads ~1.2 GB of model weights
# tests (no models needed):
python -m pytest
ruff check . ; ruff format --check .
```

The API reads `ML_SERVICE_URL=http://localhost:8000` from `.env`.

---

## 8. Deployment history and options

| Option                                                   | Status                                | Notes                                                                                                                                                                                                                            |
| -------------------------------------------------------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Hugging Face Docker Space** (CPU basic: 2 vCPU, 16 GB) | ❌ blocked                            | In 2026, creating Docker or Gradio Spaces needs PRO ($9/month), even on free hardware. The deploy guide (README steps, `git subtree push --prefix ml hf main`) was written before this was known, and the user found the paywall |
| **Hugging Face ZeroGPU (Gradio)**                        | 📋 option A, not chosen               | Would need rewriting as a Gradio app; daily GPU minutes are limited on free accounts                                                                                                                                             |
| **Oracle Cloud Always Free** (ARM, 4 OCPU / 24 GB)       | 📋 **planned next** ("C now, then B") | Runs the existing Docker image unchanged. Needs a card for identity verification (not charged), and free capacity is sometimes unavailable in a region. You manage the server yourself (firewall, SSH keys, HTTPS)               |
| **Launch without ML**                                    | ✅ current (option C)                 | The site works. The chips show "Species suggestions aren't available right now."                                                                                                                                                 |

**What has to change to switch ML on in production:**

1. Host the image somewhere with at least 2 GB of RAM (1.5 GB measured).
2. Set `ML_API_KEY` on both the ML service and Render.
3. Set `ML_SERVICE_URL` on Render to the https URL.
4. Redeploy. No code changes are needed.

**One improvement worth making:** when `ML_SERVICE_URL` isn't configured, skip queueing entirely instead of letting jobs fail against localhost. See PROJECT_MEMORY §11.
