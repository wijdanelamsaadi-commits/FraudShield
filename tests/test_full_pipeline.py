import base64
import io
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import AsyncMock, Mock, patch

from fastapi.testclient import TestClient
import httpx
from PIL import Image


with patch.object(sys, "path", [str(Path(__file__).resolve().parents[1] / "api"), *sys.path]):
    from api import main


def synthetic_selfie():
    image = io.BytesIO()
    Image.new("RGB", (8, 8)).save(image, format="PNG")
    return base64.b64encode(image.getvalue()).decode("ascii")


class TransactionValidationTests(unittest.TestCase):
    def test_transaction_endpoints_reject_out_of_range_features(self):
        routes = ("/analyze/transaction", "/analyze/autoencoder", "/pipeline/full")
        invalid_fields = (
            ("heure", -1), ("heure", 24),
            ("appareil_inconnu", -1), ("appareil_inconnu", 2),
            ("ip_etrangere", -1), ("ip_etrangere", 2),
        )
        with TestClient(main.app) as client, patch.object(main, "predict_fraud_score") as predict:
            for route in routes:
                for field, value in invalid_fields:
                    with self.subTest(route=route, field=field, value=value):
                        payload = {"montant": 100, "heure": 12}
                        payload[field] = value
                        response = client.post(route, json=payload)
                        self.assertEqual(response.status_code, 422)
                        self.assertEqual(response.json()["detail"][0]["loc"], ["body", field])
            predict.assert_not_called()

    def test_full_pipeline_accepts_boundary_hours_and_flags(self):
        with TestClient(main.app) as client, patch.object(main, "predict_fraud_score", return_value=0.1):
            for features in ({"heure": 0}, {"heure": 23, "appareil_inconnu": 1, "ip_etrangere": 1}):
                with self.subTest(features=features):
                    response = client.post("/pipeline/full", json={"montant": 100, **features})
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response.json()["decision_finale"]["decision"], "autorisee")


class FullPipelineAlertTests(unittest.TestCase):
    def test_reports_webhook_acceptance_separately_from_the_fraud_decision(self):
        payload = {"montant": 100, "heure": 12, "selfie_base64": synthetic_selfie()}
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

    def test_face_verification_failure_returns_503_without_a_fraud_incident(self):
        selfie = synthetic_selfie()
        verification = {"selfie_base64": selfie, "registered_base64": selfie, "transaction_id": "test"}
        pipeline = {**verification, "montant": 100, "heure": 12}
        detector = SimpleNamespace(DeepFace=SimpleNamespace(verify=Mock(side_effect=RuntimeError("internal diagnostic"))))
        cases = (("/verify/face", verification), ("/pipeline/full", pipeline))

        with (
            TestClient(main.app) as client,
            patch.object(main, "predict_fraud_score", return_value=0.95),
            patch.object(main, "incidents_db", []),
            patch.object(main, "trigger_n8n_alert", new_callable=AsyncMock) as alert,
        ):
            for module in (None, detector):
                for route, payload in cases:
                    with (
                        self.subTest(route=route, module_available=module is not None),
                        patch.dict(sys.modules, {"deepface": module}),
                        self.assertLogs("fraudshield", level="WARNING") as logs,
                    ):
                        response = client.post(route, json=payload)
                        self.assertEqual(response.status_code, 503)
                        self.assertEqual(response.json(), {"detail": "Vérification faciale indisponible"})
                    self.assertNotIn("internal diagnostic", "\n".join(logs.output))

            self.assertEqual(main.incidents_db, [])
            alert.assert_not_called()
