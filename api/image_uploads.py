import base64
import binascii
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

MAX_IMAGE_SIZE = 8 * 1024 * 1024
MAX_ENCODED_SIZE = 4 * ((MAX_IMAGE_SIZE + 2) // 3)


class InvalidImageUpload(ValueError):
    pass


def decode_image(payload):
    if payload.startswith("data:"):
        header, separator, payload = payload.partition(",")
        if not separator or not header.endswith(";base64"):
            raise InvalidImageUpload("Expected a base64 data URL.")
    if len(payload) > MAX_ENCODED_SIZE:
        raise InvalidImageUpload("Image exceeds the 8 MiB limit.")
    try:
        data = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError) as exc:
        raise InvalidImageUpload("Invalid base64 image.") from exc
    if not data:
        raise InvalidImageUpload("Image must not be empty.")
    if len(data) > MAX_IMAGE_SIZE:
        raise InvalidImageUpload("Image exceeds the 8 MiB limit.")
    return data


@contextmanager
def temporary_images(*payloads):
    with TemporaryDirectory(prefix="fraudshield-") as directory:
        paths = []
        for index, payload in enumerate(payloads):
            if payload is None:
                paths.append(None)
                continue
            data = decode_image(payload)
            path = Path(directory) / f"upload-{index}.jpg"
            path.write_bytes(data)
            paths.append(str(path))
        yield paths

