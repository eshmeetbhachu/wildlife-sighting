import open_clip
import torch
from PIL import Image

# a general purpose clip model; bioclip only knows species, so it can't tell a selfie from a bird
MODEL_NAME = "ViT-B-32"
PRETRAINED = "laion2b_s34b_b79k"

# only flag when the photo is very clearly one of the "not wildlife" kinds
FLAG_THRESHOLD = 0.9

WILDLIFE_PROMPTS = [
    "a photo of a wild animal",
    "a photo of a bird",
    "a blurry photo of a small bird in a tree",
    "a photo of an insect or spider",
    "a photo of a reptile or amphibian",
    "a photo of a mammal",
    "a photo of a pet cat or dog",
]

# prompt -> the short reason shown to moderators
OTHER_PROMPTS = {
    "a screenshot of a phone or computer screen": "a screenshot",
    "a photo of a page of text": "text",
    "a selfie of a person": "a person",
    "a photo of people": "people",
    "a photo of food": "food",
    "a photo of a building or a room": "a building or room",
    "a photo of a car": "a vehicle",
    "a logo or a drawing": "a drawing or logo",
    "a photo of a landscape with no animals": "a landscape with no animals",
    "a photo of a flower or plant": "a plant",
}


class WildlifeCheck:
    """Says when a photo very likely shows no animal at all (a screenshot, food, a selfie...)."""

    def __init__(self) -> None:
        # about 600 MB the first time, cached after that
        self.model, _, self.preprocess = open_clip.create_model_and_transforms(
            MODEL_NAME, pretrained=PRETRAINED
        )
        self.model.eval()

        tokenizer = open_clip.get_tokenizer(MODEL_NAME)
        self.reasons = list(OTHER_PROMPTS.values())

        with torch.inference_mode():
            features = self.model.encode_text(
                tokenizer(WILDLIFE_PROMPTS + list(OTHER_PROMPTS))
            )
            self.text_features = features / features.norm(dim=-1, keepdim=True)

    def check(self, image: Image.Image) -> tuple[str, float] | None:
        """Returns (reason, confidence) when the photo looks like it isn't wildlife."""
        with torch.inference_mode():
            pixels = self.preprocess(image.convert("RGB")).unsqueeze(0)
            features = self.model.encode_image(pixels)
            features = features / features.norm(dim=-1, keepdim=True)

            logits = self.model.logit_scale.exp() * features @ self.text_features.T
            probabilities = logits.softmax(dim=-1)[0]

        other = probabilities[len(WILDLIFE_PROMPTS) :]
        confidence = float(other.sum())

        if confidence < FLAG_THRESHOLD:
            return None

        return self.reasons[int(other.argmax())], round(confidence, 4)
