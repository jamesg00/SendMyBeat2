"""Public Contact form uses the same SMTP/SendGrid path as Beat of the Week."""
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi import HTTPException

from backend import server


class FakeRequest:
    def __init__(self, host="203.0.113.9"):
        self.client = MagicMock(host=host)
        self.headers = {}


@pytest.mark.asyncio
async def test_contact_info_uses_team_inbox():
    with patch.object(server, "CONTACT_EMAIL", "team@sendmybeat.com"), patch.object(
        server, "_email_sending_configured", return_value=True
    ):
        out = await server.contact_info()
    assert out == {"email": "team@sendmybeat.com", "form_enabled": True}


@pytest.mark.asyncio
async def test_send_contact_uses_account_email_with_reply_to():
    send = AsyncMock(return_value=True)
    with patch.object(server, "CONTACT_EMAIL", "team@sendmybeat.com"), patch.object(
        server, "_email_sending_configured", return_value=True
    ), patch.object(server, "_check_rate_limit_persistent", new=AsyncMock()), patch.object(
        server, "_send_account_email", new=send
    ):
        out = await server.send_contact(
            server.ContactRequest(name="Alex", email="alex@example.com", message="Need help with tags please"),
            FakeRequest(),
        )
    assert out == {"ok": True}
    send.assert_awaited_once()
    args, kwargs = send.await_args
    assert args[0] == "team@sendmybeat.com"
    assert "Alex" in args[1]
    assert "Need help with tags please" in args[2]
    assert kwargs.get("reply_to") == "alex@example.com"


@pytest.mark.asyncio
async def test_send_contact_rejects_when_email_not_configured():
    with patch.object(server, "CONTACT_EMAIL", "team@sendmybeat.com"), patch.object(
        server, "_email_sending_configured", return_value=False
    ), patch.object(server, "_check_rate_limit_persistent", new=AsyncMock()):
        with pytest.raises(HTTPException) as raised:
            await server.send_contact(
                server.ContactRequest(name="Alex", email="alex@example.com", message="Need help with tags please"),
                FakeRequest(),
            )
    assert raised.value.status_code == 503
