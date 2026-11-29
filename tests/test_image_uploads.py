import base64
from pathlib import Path
import unittest

from api.image_uploads import InvalidImageUpload, MAX_ENCODED_SIZE, temporary_images


class TemporaryImagesTests(unittest.TestCase):
    def test_independent_paths_and_cleanup(self):
        payload = base64.b64encode(b"image fixture").decode()
        with temporary_images(payload, None) as (first, absent):
            with temporary_images("data:image/jpeg;base64," + payload) as (other,):
                self.assertNotEqual(first, other)
                self.assertEqual(Path(first).read_bytes(), b"image fixture")
                self.assertIsNone(absent)
            self.assertFalse(Path(other).exists())
        self.assertFalse(Path(first).exists())

    def test_cleanup_after_failed_analysis(self):
        with self.assertRaises(RuntimeError):
            with temporary_images("YWJj") as (upload,):
                raise RuntimeError("analysis failed")
        self.assertFalse(Path(upload).exists())

    def test_rejects_empty_invalid_and_oversized_values(self):
        for payload in ("", "not/base64!", "data:image/jpeg,abc", "A" * (MAX_ENCODED_SIZE + 1)):
            with self.assertRaises(InvalidImageUpload):
                with temporary_images(payload):
                    self.fail("unexpected upload")

