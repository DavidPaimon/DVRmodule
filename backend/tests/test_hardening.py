import json
import logging

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import Settings
from app.core.allowed_actions import load_allowed_actions
from app.core.crypto import csrf_token, make_fernet
from app.core.ratelimit import LoginRateLimiter
from app.core.session import Session, seal
from app.core.store import MemoryStore
from app.main import create_app
from tests.conftest import CMS, make_settings, mock_login

LOGIN = {"account": "admin", "password": "pw"}
URL = f"{CMS}/StandardVehicleAction_list.action"


def test_secret_validation():
    base = {"cms_base_url": CMS, "_env_file": None}
    with pytest.raises(ValidationError):
        Settings(session_secret="short", **base)
    with pytest.raises(ValidationError):
        Settings(session_secret="cambia-esto-por-un-secreto-largo-y-aleatorio", **base)
    with pytest.raises(ValidationError):
        Settings(session_secret="a" * 32, session_secret_previous="corto", **base)


@pytest.mark.parametrize("origin", ["*", "ftp://a.com", "http://a.com/", "a.com", "http://a b"])
def test_bad_origins(origin):
    with pytest.raises(ValidationError):
        make_settings(allowed_origins=[origin])


def test_good_origins():
    assert make_settings(allowed_origins=["https://a.com:8443", "http://localhost:5173"])


def test_secret_rotation(cms):
    old = make_settings(session_secret="o" * 32)
    new = make_settings(session_secret="n" * 32, session_secret_previous="o" * 32)
    session = Session("sid1", "admin", "J", "W", 9999999999, 9999999999)
    token = seal(make_fernet(old.secrets), session)
    with TestClient(create_app(new)) as c:
        mock_login(cms)
        c.cookies.set("dvr_session", token)
        cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(json={})
        cms.get(f"{CMS}/StandardLoginAction_information.action").respond(json={})
        assert c.get("/api/auth/me").status_code == 200
    with TestClient(create_app(make_settings(session_secret="z" * 32))) as c:
        c.cookies.set("dvr_session", token)
        assert c.get("/api/auth/me").status_code == 401


def test_csrf_bound_to_session(logged, cms):
    cms.route(url=URL).respond(json={})
    token = logged.headers["X-CSRF-Token"]
    assert logged.post("/api/cms/StandardVehicleAction_list", json={}).status_code == 200
    forged = "attacker-token"
    logged.cookies.delete("dvr_csrf")
    logged.cookies.set("dvr_csrf", forged)
    r = logged.post(
        "/api/cms/StandardVehicleAction_list", json={}, headers={"X-CSRF-Token": forged}
    )
    assert r.status_code == 403 and r.json()["code"] == "csrf"
    assert token != forged


def test_csrf_token_is_hmac_of_sid(client, cms):
    mock_login(cms)
    body = client.post("/api/auth/login", json=LOGIN).json()
    assert body["csrfCookie"] == "dvr_csrf"
    assert body["csrfToken"] == client.cookies.get("dvr_csrf")
    assert len(body["csrfToken"]) >= 40
    assert csrf_token("a" * 32, "s1") != csrf_token("a" * 32, "s2")


def test_host_prefix_when_secure(cms):
    mock_login(cms)
    with TestClient(
        create_app(make_settings(cookie_secure=True)), base_url="https://testserver"
    ) as c:
        r = c.post("/api/auth/login", json=LOGIN)
        assert r.json()["csrfCookie"] == "__Host-dvr_csrf"
        names = [h.split("=")[0] for h in r.headers.get_list("set-cookie")]
        assert names == ["__Host-dvr_session", "__Host-dvr_csrf"]
        assert "strict-transport-security" in r.headers


def test_no_hsts_when_not_secure(client):
    assert "strict-transport-security" not in client.get("/api/health").headers
    assert client.get("/api/health").headers["permissions-policy"] == (
        "camera=(), geolocation=(), microphone=(self)"
    )


def test_security_headers_on_500(logged, cms, monkeypatch):
    monkeypatch.setattr("app.core.passthrough.decrypt_fields", lambda *_: 1 / 0)
    cms.get(URL).respond(json={"a": 1})
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.status_code == 500 and r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["permissions-policy"]


def test_allowlist(logged, cms):
    cms.get(f"{CMS}/AccountAction_getControlListDetail.action").respond(json={})
    assert logged.get("/api/cms/AccountAction_getControlListDetail").status_code == 200
    r = logged.get("/api/cms/FooAction_bar")
    assert r.status_code == 403 and r.json()["code"] == "action_not_allowed"
    assert "StandardH5Action_getMapHttpsPort" in load_allowed_actions([])
    assert "ZzAction_x" in load_allowed_actions(["ZzAction_x"])


def test_cms_message_sanitized(logged, cms):
    cms.get(URL).respond(json={"result": 7, "message": "a\nb\x00" + "x" * 500})
    msg = logged.get("/api/cms/StandardVehicleAction_list").json()["message"]
    assert len(msg) == 200 and "\n" not in msg and "\x00" not in msg


@pytest.mark.parametrize(
    ("ctype", "disp", "exp_ctype", "attach"),
    [
        ("text/html; charset=utf-8", None, "text/plain; charset=utf-8", True),
        ("image/svg+xml", None, "image/svg+xml", True),
        ("application/xml", "inline", "application/xml", True),
        ("application/pdf", None, "application/pdf", False),
        ("text/html", 'attachment; filename="a.html"', "text/plain", True),
    ],
)
def test_active_content_neutralized(logged, cms, ctype, disp, exp_ctype, attach):
    headers = {"content-type": ctype}
    if disp:
        headers["content-disposition"] = disp
    cms.get(URL).respond(content=b"<script>1</script>", headers=headers)
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.headers["content-type"] == exp_ctype
    assert r.headers["content-security-policy"] == "default-src 'none'; sandbox"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert ("attachment" in r.headers.get("content-disposition", "")) is attach


def test_text_html_fallback_neutralized(logged, cms):
    cms.get(URL).respond(content=b"<html>x", headers={"content-type": "text/html"})
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.headers["content-type"].startswith("text/plain")
    assert "attachment" in r.headers["content-disposition"]


async def test_ratelimit_account_global_and_normalized():
    rl = LoginRateLimiter(MemoryStore(), 5, 3, 300)
    await rl.reserve("1.1.1.1", "Admin")
    await rl.reserve("2.2.2.2", "ADMIN")
    await rl.reserve("3.3.3.3", "ａｄｍｉｎ")  # fullwidth, NFKC
    from app.core.errors import AppError

    with pytest.raises(AppError) as e:
        await rl.reserve("4.4.4.4", "admin")
    assert e.value.status == 429 and e.value.headers["Retry-After"]
    await rl.reset("1.1.1.1", "admin")
    await rl.reserve("4.4.4.4", "admin")


async def test_ratelimit_window_expires():
    import asyncio

    store = MemoryStore()
    rl = LoginRateLimiter(store, 2, 10, 1)
    for i in range(50):
        await rl.reserve("ip", f"user{i}")
    await asyncio.sleep(1.1)
    await rl.reserve("ip", "user0")
    await rl.reserve("ip", "user0")


def test_concurrent_logins_cannot_exceed_limit(cms):
    import asyncio

    import httpx
    import respx

    async def run():
        app = create_app(make_settings())
        gate = asyncio.Event()

        async def slow(request):
            await gate.wait()
            return httpx.Response(200, json={"result": 1})

        with respx.mock() as router:
            router.post(f"{CMS}/StandardApiAction_login.action").mock(side_effect=slow)
            async with app.router.lifespan_context(app):
                transport = httpx.ASGITransport(app=app)
                async with httpx.AsyncClient(transport=transport, base_url="http://t") as c:
                    tasks = [
                        asyncio.create_task(c.post("/api/auth/login", json=LOGIN))
                        for _ in range(12)
                    ]
                    await asyncio.sleep(0.3)
                    gate.set()
                    return sorted(r.status_code for r in await asyncio.gather(*tasks))

    codes = asyncio.run(run())
    assert codes.count(401) == 5 and codes.count(429) == 7


def test_body_limit_auth_and_stream(logged, cms):
    client = logged
    big = {"account": "a", "password": "p" * 9000}
    r = client.post("/api/auth/login", json=big)
    assert r.status_code == 413 and r.json()["code"] == "payload_too_large"
    assert r.headers["x-content-type-options"] == "nosniff"

    def chunks():
        for _ in range(5):
            yield b"x" * 300

    cms.route(url=URL).respond(json={})
    r = client.post(
        "/api/cms/StandardVehicleAction_list", content=chunks(),
        headers={"content-type": "application/json"},
    )
    assert r.status_code == 413


def test_logout_revokes_sid_and_me_cache(logged, cms):
    cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(json={})
    cms.get(f"{CMS}/StandardLoginAction_information.action").respond(json={})
    assert logged.get("/api/auth/me").status_code == 200
    stolen = logged.cookies.get("dvr_session")
    store = logged.app.state.store
    assert len(store._data) == 1
    assert logged.post("/api/auth/logout").status_code == 204
    assert store._data and all(k.startswith("rv:") for k in store._data)
    logged.cookies.set("dvr_session", stolen)
    assert logged.get("/api/auth/me").json()["code"] == "unauthenticated"


def test_idle_timeout(cms):
    with TestClient(create_app(make_settings(session_idle_seconds=-5))) as c:
        mock_login(cms)
        c.post("/api/auth/login", json=LOGIN)
        assert c.get("/api/auth/me").status_code == 401


def test_sliding_renewal_capped_by_absolute(cms):
    settings = make_settings(session_idle_seconds=100, session_ttl_seconds=100000)
    with TestClient(create_app(settings)) as c:
        mock_login(cms)
        c.post("/api/auth/login", json=LOGIN)
        old = c.cookies.get("dvr_session")
        # sesión casi ociosa: idle restante 10 s -> renueva a ~100 s
        s = c.app.state
        import time

        from app.core.session import unseal

        cur = unseal(s.fernet, old)
        short = Session(cur.sid, cur.account, cur.jsession, cur.cookie, cur.exp,
                        int(time.time()) + 10)
        c.cookies.clear()
        c.cookies.set("dvr_session", seal(s.fernet, short))
        cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(json={})
        cms.get(f"{CMS}/StandardLoginAction_information.action").respond(json={})
        r = c.get("/api/auth/me")
        assert "dvr_session=" in r.headers.get("set-cookie", "")
        value = next(
            h.split(";")[0].split("=", 1)[1]
            for h in r.headers.get_list("set-cookie")
            if h.startswith("dvr_session=")
        )
        renewed = unseal(s.fernet, value)
        assert renewed.idle_exp > short.idle_exp and renewed.idle_exp <= renewed.exp
    # tope absoluto
    capped = make_settings(session_idle_seconds=1000, session_ttl_seconds=60)
    with TestClient(create_app(capped)) as c:
        mock_login(cms)
        c.post("/api/auth/login", json=LOGIN)
        cur = unseal(c.app.state.fernet, c.cookies.get("dvr_session"))
        assert cur.idle_exp == cur.exp


def test_httpx_loggers_quiet():
    create_app(make_settings())
    assert logging.getLogger("httpx").level == logging.WARNING
    assert logging.getLogger("httpcore").level == logging.WARNING


def test_json_roundtrip_login_body_has_no_secrets(client, cms):
    mock_login(cms)
    body = client.post("/api/auth/login", json=LOGIN).json()
    assert "JS1" not in json.dumps(body)
