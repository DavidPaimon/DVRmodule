import io
import json
import logging

import httpx
import pytest
from fakeredis import FakeServer
from fastapi import Depends
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.core.base import build_base_app
from app.core.logging import JsonFormatter, redact
from app.core.session import Session, get_session
from app.main import create_app
from tests.conftest import CMS, make_settings, mock_login
from tests.test_store import fake_redis

SESSION = Depends(get_session)
LOGIN = {"account": "admin", "password": "PWSECRET"}


def lines(stream, logger=None):
    rows = [json.loads(x) for x in stream.getvalue().splitlines()]
    return [r for r in rows if logger is None or r["logger"] == logger]


def test_request_id_generated_and_echoed(client):
    r = client.get("/api/health")
    assert len(r.headers["x-request-id"]) == 32
    r = client.get("/api/health", headers={"X-Request-ID": "abc-12345_X.y"})
    assert r.headers["x-request-id"] == "abc-12345_X.y"


@pytest.mark.parametrize("bad", ["short", "x" * 65, "bad id here!", "a/b/c/d/e/f/g"])
def test_invalid_request_id_replaced(client, bad):
    r = client.get("/api/health", headers={"X-Request-ID": bad})
    assert r.headers["x-request-id"] != bad and len(r.headers["x-request-id"]) == 32


def test_request_id_on_errors(client):
    assert client.get("/api/auth/me").headers["x-request-id"]
    r = client.post("/api/auth/login", content=b"x" * 9000)
    assert r.status_code == 413 and r.headers["x-request-id"]


def test_access_log_fields_and_request_id(logged, cms, log_stream):
    cms.get(f"{CMS}/report/x").respond(json={})
    r = logged.get("/api/rest/report/x?jsession=LEAK", headers={"X-Request-ID": "req-12345678"})
    entry = lines(log_stream, "dvr.access")[-1]
    assert entry["request_id"] == "req-12345678" == r.headers["x-request-id"]
    assert (entry["method"], entry["status"], entry["account"]) == ("GET", 200, "admin")
    assert entry["route"] == "/api/rest/{path:path}" and entry["path"] == "/api/rest/report/x"
    assert isinstance(entry["duration_ms"], int)
    assert "LEAK" not in log_stream.getvalue()


def test_no_secrets_in_any_log(cms):
    with TestClient(create_app(make_settings()), raise_server_exceptions=False) as c:
        stream = io.StringIO()
        for h in logging.getLogger().handlers:
            if getattr(h, "_dvr", False):
                h.setStream(stream)
        mock_login(cms, jsession="JSLEAK", cookie="COOKIELEAK")
        r = c.post("/api/auth/login", json=LOGIN)
        c.headers["X-CSRF-Token"] = r.json()["csrfToken"]
        cms.get(f"{CMS}/report/x").mock(side_effect=httpx.ConnectError("jsession=JSLEAK boom"))
        c.get("/api/rest/report/x?jsession=QUERYLEAK&password=PWSECRET")
        c.post("/api/cms/StandardVehicleAction_list", json={"password": "PWSECRET"})
        logging.getLogger("dvr.test").error(
            "fallo jsession=JSLEAK Cookie: JSESSIONID=COOKIELEAK", extra={"password": "PWSECRET"},
            exc_info=ValueError("password=PWSECRET"),
        )
    out = stream.getvalue()
    assert out and "login ok" in out
    for secret in ("JSLEAK", "COOKIELEAK", "QUERYLEAK", "PWSECRET"):
        assert secret not in out


@pytest.mark.parametrize("text", [
    "GET /x?jsession=ABC&a=1", "jsession: ABC", '{"jsession": "ABC"}', "password='ABC'",
    "Cookie: JSESSIONID=ABC; other=1", "Set-Cookie: JSESSIONID=ABC; Path=/", "JSESSIONID=ABC",
    "x-csrf-token=ABC", "JSession=ABC",
])
def test_redact_formats(text):
    assert "ABC" not in redact(text)


def test_formatter_redacts_sensitive_extra_keys():
    record = logging.LogRecord("n", logging.INFO, "f", 1, "m", (), None)
    record.jsession = "ABC"
    record.cookie_value = "ABC"
    record.safe = "ok"
    out = JsonFormatter().format(record)
    assert "ABC" not in out and '"safe": "ok"' in out


def test_log_level_env():
    build_base_app(make_settings(log_level="warning"))
    assert logging.getLogger().level == logging.WARNING
    build_base_app(make_settings(log_level="INFO"))


def test_ready_ok_and_dependencies_down(client, cms):
    route = cms.get(CMS).respond(404)  # cualquier respuesta HTTP = alcanzable
    r = client.get("/api/ready")
    assert r.status_code == 200 and r.json() == {"status": "ready", "cms": "ok", "store": "ok"}
    route.mock(side_effect=httpx.ConnectTimeout("t"))
    r = client.get("/api/ready")
    assert r.status_code == 503
    assert (r.json()["code"], r.json()["cms"], r.json()["store"]) == ("not_ready", "down", "ok")


def test_ready_store_down(cms):
    server = FakeServer()
    cms.get(CMS).respond(200)
    with TestClient(create_app(make_settings(), fake_redis(server))) as c:
        server.connected = False
        r = c.get("/api/ready")
    assert r.status_code == 503 and r.json()["store"] == "down" and r.json()["cms"] == "ok"


def test_metrics_exposed_with_route_templates(logged, cms):
    cms.get(f"{CMS}/report/x").respond(json={})
    logged.get("/api/rest/report/x")
    logged.get("/api/rest/report/otro")
    logged.get("/no/existe")
    body = logged.get("/metrics").text
    assert 'route="/api/rest/{path:path}"' in body and "report/x" not in body
    assert 'route="unmatched"' in body
    assert 'dvr_upstream_requests_total{outcome="ok",upstream="cms"}' in body
    assert "dvr_http_request_seconds_bucket" in body and "jsession" not in body.lower()


def test_metrics_disabled(cms):
    with TestClient(create_app(make_settings(metrics_enabled=False))) as c:
        assert c.get("/metrics").status_code == 404


def test_build_base_app_is_reusable_by_other_entrypoint(cms):
    app = build_base_app(make_settings(), title="media")

    @app.get("/api/media/whoami")
    async def whoami(session: Session = SESSION) -> dict[str, str]:
        return {"account": session.account}

    mock_login(cms)
    with TestClient(app) as c:
        assert c.get("/api/health").status_code == 200
        assert c.get("/api/media/whoami").status_code == 401
        api = create_app(make_settings())
        with TestClient(api) as login:  # misma clave de sesión que el api
            login.post("/api/auth/login", json={"account": "admin", "password": "pw"})
            c.cookies.update(login.cookies)
        assert c.get("/api/media/whoami").json() == {"account": "admin"}
        assert not hasattr(app.state, "limiter")


@pytest.mark.parametrize("env", [
    {"redis_url": "http://x"}, {"cms_gw_scheme": "ftp"}, {"cms_https_port_map": "6603-16603"},
    {"cms_https_port_map": "6603:99999"}, {"cms_allowed_hosts": ["bad host"]},
    {"cms_allowed_hosts": ["http://x"]}, {"extra_allowed_rest_prefixes": ["../x"]},
    {"extra_allowed_rest_prefixes": ["a/b"]}, {"extra_allowed_gw": ["gateway/2"]},
    {"extra_allowed_gw": ["evil/2/9"]}, {"extra_allowed_gw": ["gateway/a/9"]},
    {"trusted_proxies": ["not-an-ip"]}, {"log_level": "LOUD"}, {"log_level": "NOTSET"},
    {"store_timeout_seconds": 0}, {"servers_cache_ttl_seconds": 0},
    {"ready_timeout_seconds": -1}, {"cms_base_url": "ftp://x"}, {"cms_base_url": "cms.test"},
])
def test_invalid_config_rejected(env):
    with pytest.raises(ValidationError):
        make_settings(**env)


def test_valid_config_properties():
    s = make_settings(
        cms_https_port_map="6603:16603;6604:16604", cms_allowed_hosts=["CMS.test", "10.0.0.1"],
        trusted_proxies=["10.0.0.0/8", "::1"], redis_url="rediss://r:6379/1",
    )
    assert s.https_port_map == {6603: 16603, 6604: 16604}
    assert s.gw_allowed_hosts == {"cms.test", "10.0.0.1"}
    assert make_settings().gw_allowed_hosts == {"cms.test"}
    assert isinstance(Settings.model_fields["metrics_enabled"].default, bool)


def test_rate_limit_ip_uses_forwarded_for_only_from_trusted_proxy(cms):
    cms.post(f"{CMS}/StandardApiAction_login.action").respond(json={"result": 1})

    def keys(peer, **kw):
        app = create_app(make_settings(**kw))
        with TestClient(app, client=(peer, 5000)) as c:
            c.post("/api/auth/login", json=LOGIN, headers={"X-Forwarded-For": "9.9.9.9, 1.2.3.4"})
            return list(app.state.store._data)

    trusted = keys("10.0.0.9", trusted_proxies=["10.0.0.0/8"])
    assert any(k.startswith("rl:ip:1.2.3.4:") for k in trusted)
    assert keys("10.0.0.9")[0].startswith("rl:ip:10.0.0.9:")  # sin TRUSTED_PROXIES: socket
    assert keys("8.8.8.8", trusted_proxies=["10.0.0.0/8"])[0].startswith("rl:ip:8.8.8.8:")


def test_unhandled_500_has_request_id_and_security_headers(cms):
    app = create_app(make_settings())

    @app.get("/api/boom")
    async def boom():
        raise RuntimeError("x")

    with TestClient(app, raise_server_exceptions=False) as c:
        r = c.get("/api/boom", headers={"X-Request-ID": "req-12345678"})
    assert r.status_code == 500 and r.json()["code"] == "internal_error"
    assert r.headers["x-request-id"] == "req-12345678"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["x-frame-options"] == "DENY"
