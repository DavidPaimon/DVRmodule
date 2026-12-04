import base64
import os

os.environ.setdefault("CMS_BASE_URL", "https://cms.test")
os.environ.setdefault("SESSION_SECRET", "x" * 32)

import pytest  # noqa: E402
import respx  # noqa: E402
from cryptography.hazmat.primitives import padding  # noqa: E402
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

CMS = "https://cms.test"


def aes_encrypt(text: str) -> str:
    padder = padding.PKCS7(128).padder()
    data = padder.update(text.encode()) + padder.finalize()
    enc = Cipher(algorithms.AES(b"ttx123456Aes1234"), modes.ECB()).encryptor()
    return base64.b64encode(enc.update(data) + enc.finalize()).decode()


def make_settings(**kw) -> Settings:
    base = {
        "cms_base_url": CMS,
        "session_secret": "s" * 32,
        "cookie_secure": False,
        "allowed_origins": ["http://front.test"],
        "max_request_body_bytes": 1000,
        "max_upstream_json_bytes": 5000,
        "extra_allowed_actions": ["StandardVehicleAction_list"],
    }
    return Settings(_env_file=None, **{**base, **kw})


@pytest.fixture
def cms():
    with respx.mock(assert_all_called=False) as router:
        yield router


@pytest.fixture
def client(cms):
    with TestClient(create_app(make_settings()), raise_server_exceptions=False) as c:
        yield c


def mock_login(cms, jsession="JS1", cookie="WEB1"):
    cms.post(f"{CMS}/StandardApiAction_login.action").respond(
        json={"result": 0, "jsession": jsession}
    )
    headers = {"set-cookie": f"JSESSIONID={cookie}; Path=/; HttpOnly"} if cookie else {}
    return cms.get(f"{CMS}/StandardLoginAction_sessionLogin.action").respond(
        200, headers=headers, text="ok"
    )


@pytest.fixture
def logged(client, cms):
    mock_login(cms)
    r = client.post("/api/auth/login", json={"account": "admin", "password": "pw"})
    assert r.status_code == 200
    client.headers["X-CSRF-Token"] = r.json()["csrfToken"]
    return client


@pytest.fixture
def make_logged(cms):
    """Fábrica de clientes con sesión iniciada: make_logged(store=..., **settings)."""
    clients: list[TestClient] = []

    def factory(store=None, **kw) -> TestClient:
        c = TestClient(create_app(make_settings(**kw), store), raise_server_exceptions=False)
        c.__enter__()
        clients.append(c)
        mock_login(cms)
        r = c.post("/api/auth/login", json={"account": "admin", "password": "pw"})
        assert r.status_code == 200, r.text
        c.headers["X-CSRF-Token"] = r.json()["csrfToken"]
        return c

    yield factory
    for c in clients:
        c.__exit__(None, None, None)


@pytest.fixture
def log_stream():
    """Captura la salida JSON del handler de la app (pedir DESPUÉS de crear la app)."""
    import io
    import logging

    stream = io.StringIO()
    for handler in logging.getLogger().handlers:
        if getattr(handler, "_dvr", False):
            handler.setStream(stream)
    return stream
