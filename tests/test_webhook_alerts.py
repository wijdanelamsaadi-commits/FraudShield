import unittest
from unittest.mock import AsyncMock, patch

import httpx

from api.webhook_alerts import trigger_n8n_alert


class WebhookAlertTests(unittest.IsolatedAsyncioTestCase):
    async def test_uses_http_success_status_to_confirm_delivery(self):
        url = "https://example.invalid/alerts"
        incident = {"incident_id": "fixture"}
        with patch("api.webhook_alerts.httpx.AsyncClient") as client_factory:
            post = AsyncMock()
            client_factory.return_value.__aenter__.return_value.post = post
            for status, expected in ((200, True), (202, True), (204, True), (302, False), (500, False)):
                with self.subTest(status=status):
                    post.reset_mock()
                    post.return_value = httpx.Response(status)
                    self.assertIs(await trigger_n8n_alert(url, incident), expected)
                    post.assert_awaited_once_with(url, json=incident)

    async def test_skips_missing_webhook_and_handles_timeouts(self):
        with patch("api.webhook_alerts.httpx.AsyncClient") as client_factory:
            self.assertFalse(await trigger_n8n_alert("", {}))
            client_factory.assert_not_called()
            client_factory.return_value.__aenter__.return_value.post.side_effect = httpx.ReadTimeout("detail")
            with self.assertLogs("fraudshield", level="WARNING") as logs:
                self.assertFalse(await trigger_n8n_alert("https://example.invalid/alerts", {}))
            self.assertEqual(logs.output, ["WARNING:fraudshield:n8n webhook failed (ReadTimeout)"])
