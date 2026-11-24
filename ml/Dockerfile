# image for the hugging face space (docker sdk); also works anywhere else docker runs
FROM python:3.13-slim

# hugging face runs spaces as user 1000
RUN useradd --create-home --uid 1000 app
USER app
WORKDIR /home/app/service

ENV PATH="/home/app/.local/bin:$PATH" \
    HF_HOME=/home/app/.cache/huggingface \
    PYTHONUNBUFFERED=1

COPY --chown=app requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

COPY --chown=app app ./app

# downloads both models (~1.2 GB) while building, so the space starts fast and never
# re-downloads them after a restart (its disk is wiped every time)
RUN python -c "from app.classifier import SpeciesClassifier; from app.wildlife_check import WildlifeCheck; SpeciesClassifier(); WildlifeCheck()"

EXPOSE 7860
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "7860"]
