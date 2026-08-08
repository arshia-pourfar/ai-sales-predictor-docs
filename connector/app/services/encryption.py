"""AES-GCM encryption service for store database credentials.

Passwords are NEVER stored in plain text. The connector encrypts them
with AES-256-GCM before persisting, and decrypts them only when it needs
to establish a connection to the customer's database.

Format of the stored value:
    base64(nonce) || ':' || base64(ciphertext)
"""

import base64
import logging
import os

from cryptography.hazmat.primitives.ciphers.aead import AESGCM

from ..config import settings

logger = logging.getLogger(__name__)


class EncryptionService:
    def __init__(self, key: bytes | None = None) -> None:
        self._key = key or settings.encryption_secret

    def encrypt(self, plaintext: str) -> str:
        """Encrypt a plaintext password; returns nonce:ciphertext base64."""
        if not plaintext:
            return ""
        aesgcm = AESGCM(self._key)
        nonce = os.urandom(12)
        ciphertext = aesgcm.encrypt(nonce, plaintext.encode("utf-8"), None)
        return base64.urlsafe_b64encode(nonce).decode() + ":" + base64.urlsafe_b64encode(ciphertext).decode()

    def decrypt(self, token: str) -> str:
        """Decrypt a previously stored value back to plaintext."""
        if not token:
            return ""
        try:
            nonce_b64, cipher_b64 = token.split(":", 1)
            nonce = base64.urlsafe_b64decode(nonce_b64)
            ciphertext = base64.urlsafe_b64decode(cipher_b64)
            aesgcm = AESGCM(self._key)
            return aesgcm.decrypt(nonce, ciphertext, None).decode("utf-8")
        except Exception as exc:  # noqa: BLE001
            logger.error("Failed to decrypt credential: %s", exc)
            raise ValueError("Unable to decrypt stored credential — ENCRYPTION_KEY may have changed") from exc


encryption_service = EncryptionService()