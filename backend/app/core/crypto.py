import base64
import hashlib
import hmac
from functools import lru_cache

from cryptography.fernet import Fernet, MultiFernet
from cryptography.hazmat.primitives import hashes, padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

CMS_AES_KEY = b"ttx123456Aes1234"


def cms_decrypt(b64: str) -> str:
    raw = base64.b64decode(b64, validate=True)
    decryptor = Cipher(algorithms.AES(CMS_AES_KEY), modes.ECB()).decryptor()  # noqa: S305
    padded = decryptor.update(raw) + decryptor.finalize()
    unpadder = padding.PKCS7(128).unpadder()
    return (unpadder.update(padded) + unpadder.finalize()).decode("utf-8")


@lru_cache(maxsize=16)
def _derive(secret: str, purpose: bytes) -> bytes:
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=purpose).derive(
        secret.encode()
    )


def make_fernet(secrets: list[str]) -> MultiFernet:
    """Cifra con el primer secreto y descifra con cualquiera (rotación)."""
    return MultiFernet(
        [Fernet(base64.urlsafe_b64encode(_derive(s, b"dvr-session"))) for s in secrets]
    )


def csrf_token(secret: str, sid: str) -> str:
    mac = hmac.new(_derive(secret, b"dvr-csrf"), sid.encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(mac).decode().rstrip("=")
