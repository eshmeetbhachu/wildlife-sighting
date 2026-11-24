import io
import os
from urllib.parse import urlparse

import httpx
from PIL import Image

MAX_IMAGE_BYTES = 15 * 1024 * 1024

# the service only fetches photos from our image host, so it can't be used to reach other servers
ALLOWED_HOSTS = set(os.getenv("ALLOWED_IMAGE_HOSTS", "res.cloudinary.com").split(","))


class ImageError(Exception):
    pass


def check_image_url(url: str) -> None:
    parsed = urlparse(url)

    if parsed.scheme != "https" or parsed.hostname not in ALLOWED_HOSTS:
        raise ImageError(
            f"Images can only be loaded from: {', '.join(sorted(ALLOWED_HOSTS))}"
        )


def download_image(url: str) -> Image.Image:
    check_image_url(url)

    try:
        with httpx.stream(
            "GET",
            url,
            headers={"User-Agent": "wildlife-map-ml/1.0"},
            timeout=10,
            follow_redirects=False,
        ) as response:
            response.raise_for_status()

            data = bytearray()
            for chunk in response.iter_bytes():
                data.extend(chunk)
                if len(data) > MAX_IMAGE_BYTES:
                    raise ImageError("Image is too large")
    except httpx.HTTPError as err:
        raise ImageError(f"Could not download image: {err}") from err

    try:
        image = Image.open(io.BytesIO(data))
        image.load()
    except Exception as err:
        raise ImageError("File is not a readable image") from err

    return image
