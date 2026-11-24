import hashlib
import json
import threading
from dataclasses import dataclass

import open_clip
import torch
from PIL import Image

MODEL_NAME = "hf-hub:imageomics/bioclip"


@dataclass(frozen=True)
class SpeciesLabel:
    id: int
    scientific_name: str
    common_name: str


class SpeciesClassifier:
    """Zero-shot species classifier: compares a photo with a list of species names."""

    name = "bioclip"

    def __init__(self) -> None:
        # downloads about 600 MB the first time, then loads from the local cache
        self.model, _, self.preprocess = open_clip.create_model_and_transforms(
            MODEL_NAME
        )
        self.tokenizer = open_clip.get_tokenizer(MODEL_NAME)
        self.model.eval()

        self._text_cache: dict[str, torch.Tensor] = {}
        self._lock = threading.Lock()

    def _text_features(self, species: list[SpeciesLabel]) -> torch.Tensor:
        # the species list rarely changes, so its text embeddings are worked out once and reused
        key = hashlib.sha1(
            json.dumps(
                [(s.id, s.scientific_name, s.common_name) for s in species]
            ).encode()
        ).hexdigest()

        with self._lock:
            if key in self._text_cache:
                return self._text_cache[key]

        prompts = [f"a photo of {s.common_name} ({s.scientific_name})" for s in species]

        with torch.inference_mode():
            features = self.model.encode_text(self.tokenizer(prompts))
            features = features / features.norm(dim=-1, keepdim=True)

        with self._lock:
            # only a few lists are ever in use, so a tiny cache is enough
            if len(self._text_cache) >= 4:
                self._text_cache.clear()
            self._text_cache[key] = features

        return features

    def predict(
        self, image: Image.Image, species: list[SpeciesLabel], top_k: int
    ) -> list[tuple[int, float]]:
        """Returns (species id, confidence) pairs, most likely first."""
        text_features = self._text_features(species)

        with torch.inference_mode():
            pixels = self.preprocess(image.convert("RGB")).unsqueeze(0)
            image_features = self.model.encode_image(pixels)
            image_features = image_features / image_features.norm(dim=-1, keepdim=True)

            logits = self.model.logit_scale.exp() * image_features @ text_features.T
            probabilities = logits.softmax(dim=-1)[0]

        top = probabilities.topk(min(top_k, len(species)))

        return [
            (species[index].id, round(float(probability), 4))
            for probability, index in zip(top.values, top.indices)
        ]
