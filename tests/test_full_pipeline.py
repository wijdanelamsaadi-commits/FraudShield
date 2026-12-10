import base64
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import AsyncMock, patch

from fastapi.testclient import TestClient
import httpx
from PIL import Image


with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "api"), *sys.path]):
    from api import main


class FullPipelineAlertTests(unittest.TestCase):
    def test_reports_webhook_acceptance_separately_from_the_fraud_decision(self):
        image = io.BytesIO()
        Image.new("RGB", (8, 8)).save(image, format="PNG")
        payload = {
            "montant": 100,
            "heure": 12,
            "selfie_base64": base64.b64encode(image.getvalue()).decode("ascii"),
        }
        webhook_url = "https://example.invalid/alerts"
        cases = (
            ("", None, False, "Webhook n8n non configuré"),
            (webhook_url, 503, False, "Échec de la notification n8n"),
            (webhook_url, 202, True, "Requête acceptée par le webhook n8n"),
        )

        with TestClient(main.app) as client:
            for url, status, accepted, message in cases:
                with (
                    self.subTest(http_status=status),
                    patch.object(main, "N8N_WEBHOOK_URL", url),
                    patch.object(main, "predict_fraud_score", return_value=0.95),
                    patch.object(main, "verify_face", return_value={"verified": False, "similarity": 0.2}),
                    patch.object(main, "incidents_db", []),
                    patch.object(httpx, "AsyncClient") as client_factory,
                ):
                    if status is not None:
                        post = AsyncMock(return_value=httpx.Response(status))
                        client_factory.return_value.__aenter__.return_value.post = post

                    response = client.post("/pipeline/full", json=payload)
                    self.assertEqual(response.status_code, 200)
                    result = response.json()
                    self.assertEqual(result["decision_finale"]["decision"], "fraude_bloquee")
                    self.assertIn(message, result["decision_finale"]["message"])
                    self.assertIs(result["etape_3_n8n"]["triggered"], bool(url))
                    self.assertIs(result["etape_3_n8n"]["webhook_success"], accepted)
                    self.assertEqual(main.incidents_db, [result["incident"]])
                    if status is None:
                        client_factory.assert_not_called()
                    else:
                        post.assert_awaited_once_with(url, json=result["incident"])
