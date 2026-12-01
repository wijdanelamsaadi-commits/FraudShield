import base64
from io import BytesIO
from pathlib import Path
import unittest
from unittest.mock import patch

from PIL import Image

from api import image_uploads
from api.image_uploads import InvalidImageUpload, MAX_ENCODED_SIZE, temporary_images


class TemporaryImagesTests(unittest.TestCase):
    def setUp(self):
        with BytesIO() as content, Image.new("RGB", (2, 2)) as image:
            image.save(content, format="PNG")
            self.image_bytes = content.getvalue()
        self.payload = base64.b64encode(self.image_bytes).decode()

    def test_independent_paths_and_cleanup(self):
        with temporary_images(self.payload, None) as (first, absent):
            with temporary_images("data:image/png;base64," + self.payload) as (other,):
                self.assertNotEqual(first, other)
                self.assertEqual(Path(first).read_bytes(), self.image_bytes)
                self.assertIsNone(absent)
            self.assertFalse(Path(other).exists())
        self.assertFalse(Path(first).exists())

    def test_cleanup_after_failed_analysis(self):
        with self.assertRaises(RuntimeError):
            with temporary_images(self.payload) as (upload,):
                raise RuntimeError("analysis failed")
        self.assertFalse(Path(upload).exists())

    def test_rejects_empty_invalid_and_oversized_values(self):
        for payload in ("", "not/base64!", "data:image/jpeg,abc", "YWJj", "A" * (MAX_ENCODED_SIZE + 1)):
            with self.assertRaises(InvalidImageUpload):
                with temporary_images(payload):
                    self.fail("unexpected upload")

    def test_rejects_images_over_pixel_limit(self):
        with patch.object(image_uploads, "MAX_IMAGE_PIXELS", 3):
            with self.assertRaisesRegex(InvalidImageUpload, "megapixel"):
                with temporary_images(self.payload):
                    self.fail("unexpected upload")

    def test_rejects_jpeg_with_truncated_pixel_data(self):
        with BytesIO() as content, Image.new("RGB", (128, 128)) as image:
            image.save(content, format="JPEG")
            complete = content.getvalue()
        with temporary_images(base64.b64encode(complete).decode()) as (upload,):
            self.assertEqual(Path(upload).read_bytes(), complete)
        incomplete = complete[:-40]
        payload = base64.b64encode(incomplete).decode()
        with self.assertRaisesRegex(InvalidImageUpload, "unreadable or incomplete"):
            with temporary_images(payload):
                self.fail("incomplete JPEG passed validation")
