import logging

import httpx


logger = logging.getLogger("fraudshield")


async def trigger_n8n_alert(webhook_url: str, incident: dict) -> bool:
    if not webhook_url:
        logger.info("Skipping n8n alert because no webhook is configured")
        return False

    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(webhook_url, json=incident)
    except httpx.HTTPError as error:
        logger.warning("n8n webhook failed (%s)", type(error).__name__)
        return False
    except httpx.InvalidURL:
        logger.warning("n8n webhook URL is invalid")
        return False

    logger.info("n8n webhook response: %d", response.status_code)
    return response.is_success
