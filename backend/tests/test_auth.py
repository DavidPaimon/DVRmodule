import json

import httpx
from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import CMS, aes_encrypt, make_settings, mock_login

LOGIN = {"account": "admin", "password": "pw"}


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/health").headers["x-content-type-options"] == "nosniff"


def test_login_ok(client, cms):
    sess = mock_login(cms)
    r = client.post("/api/auth/login", json=LOGIN)
    assert r.status_code == 200
    body = r.json()
    assert body["account"] == "admin" and body["csrfToken"]
    assert client.cookies.get("dvr_csrf") == body["csrfToken"]
    raw = r.headers.get_list("set-cookie")
    session_cookie = next(c for c in raw if c.startswith("dvr_session="))
    assert "httponly" in session_cookie.lower() and "samesite=lax" in session_cookie.lower()
    assert "JS1" not in session_cookie and "WEB1" not in session_cookie
    assert sess.calls.last.request.url.params["userSession"] == "JS1"


def test_login_bad_credentials(client, cms):
    cms.post(f"{CMS}/StandardApiAction_login.action").respond(json={"result": 1})
    r = client.post("/api/auth/login", json=LOGIN)
    assert r.status_code == 401 and r.json()["code"] == "invalid_credentials"
    assert "dvr_session" not in client.cookies


def test_login_rate_limit(client, cms):
    cms.post(f"{CMS}/StandardApiAction_login.action").respond(json={"result": 1})
    for _ in range(5):
        assert client.post("/api/auth/login", json=LOGIN).status_code == 401
    r = client.post("/api/auth/login", json=LOGIN)
    assert r.status_code == 429
    assert r.json()["code"] == "too_many_attempts" and r.json()["retryAfter"] > 0
    other = client.post("/api/auth/login", json={"account": "otro", "password": "x"})
    assert other.status_code == 401


def test_login_upstream_down(client, cms):
    cms.post(f"{CMS}/StandardApiAction_login.action").mock(side_effect=httpx.ConnectError("x"))
    r = client.post("/api/auth/login", json=LOGIN)
    assert r.status_code == 502 and r.json()["code"] == "upstream_unavailable"


def test_login_timeout(client, cms):
    cms.post(f"{CMS}/StandardApiAction_login.action").mock(side_effect=httpx.ReadTimeout("x"))
    assert client.post("/api/auth/login", json=LOGIN).json()["code"] == "upstream_unavailable"


def test_login_malformed_upstream_json(client, cms):
    cms.post(f"{CMS}/StandardApiAction_login.action").respond(text="<html>")
    r = client.post("/api/auth/login", json=LOGIN)
    assert r.status_code == 502


def test_login_missing_set_cookie(client, cms):
    mock_login(cms, cookie=None)
    assert client.post("/api/auth/login", json=LOGIN).status_code == 502


def test_login_invalid_input(client):
    for body in (
        {}, {"account": "", "password": "x"}, {"account": "  ", "password": "x"},
        {"account": "a", "password": ""}, {"account": "a" * 65, "password": "x"},
        {"account": "a", "password": "p" * 129},
    ):
        r = client.post("/api/auth/login", json=body)
        assert r.status_code == 400 and r.json()["code"] == "invalid_input"


def test_me(logged, cms):
    pages = [{"privi": 1, "url": "/a", "name": "A", "id": 1}]
    nav = cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(
        json={
            "result": 0, "privilege": ",1,2,21,", "pages": aes_encrypt(json.dumps(pages)),
            "clientLogin": 0, "isAdmin": True, "obj": {"x": 1},
        }
    )
    cms.get(f"{CMS}/StandardLoginAction_information.action").respond(
        json={"ServerVersion": "7.33"}
    )
    r = logged.get("/api/auth/me")
    assert r.status_code == 200
    assert r.json() == {
        "account": "admin", "privileges": [1, 2, 21], "menu": pages,
        "flags": {"clientLogin": 0, "isAdmin": True}, "serverVersion": "7.33",
    }
    req = nav.calls.last.request
    assert req.headers["cookie"] == "JSESSIONID=WEB1"
    assert req.url.params["jsession"] == "JS1" and req.url.params["vType"] == "V7"
    logged.get("/api/auth/me")
    assert nav.call_count == 1


def test_me_empty_values(logged, cms):
    cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(
        json={"privilege": "", "pages": ""}
    )
    cms.get(f"{CMS}/StandardLoginAction_information.action").mock(
        side_effect=httpx.ConnectError("x")
    )
    r = logged.get("/api/auth/me")
    assert r.json()["privileges"] == [] and r.json()["menu"] == []
    assert r.json()["serverVersion"] is None


def test_me_bad_pages(logged, cms):
    cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(
        json={"privilege": "1", "pages": "not-base64!!"}
    )
    cms.get(f"{CMS}/StandardLoginAction_information.action").respond(json={})
    r = logged.get("/api/auth/me")
    assert r.status_code == 502


def test_me_session_expired(logged, cms):
    cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(json={"result": 5})
    r = logged.get("/api/auth/me")
    assert r.status_code == 401 and r.json()["code"] == "session_expired"


def test_me_unauthenticated(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401 and r.json()["code"] == "unauthenticated"


def test_logout(logged, cms):
    r = logged.post("/api/auth/logout")
    assert r.status_code == 204
    assert "dvr_session" not in logged.cookies
    assert not [c for c in cms.calls if "logout" in str(c.request.url).lower()]
    assert logged.get("/api/auth/me").status_code == 401


def test_logout_requires_csrf(logged):
    del logged.headers["X-CSRF-Token"]
    r = logged.post("/api/auth/logout")
    assert r.status_code == 403 and r.json()["code"] == "csrf"


def test_tampered_cookie(client):
    client.cookies.set("dvr_session", "garbage")
    assert client.get("/api/auth/me").json()["code"] == "unauthenticated"


def test_expired_session(cms):
    with TestClient(create_app(make_settings(session_ttl_seconds=-10))) as c:
        mock_login(cms)
        c.post("/api/auth/login", json=LOGIN)
        assert c.get("/api/auth/me").json()["code"] == "unauthenticated"
