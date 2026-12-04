import base64
import hashlib

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

CMS_AES_KEY = b"ttx123456Aes1234"


def cms_decrypt(b64: str) -> str:
    raw = base64.b64decode(b64, validate=True)
    decryptor = Cipher(algorithms.AES(CMS_AES_KEY), modes.ECB()).decryptor()  # noqa: S305
    padded = decryptor.update(raw) + decryptor.finalize()
    unpadder = padding.PKCS7(128).unpadder()
    return (unpadder.update(padded) + unpadder.finalize()).decode("utf-8")


def make_fernet(secret: str) -> Fernet:
    return Fernet(base64.urlsafe_b64encode(hashlib.sha256(secret.encode()).digest()))
