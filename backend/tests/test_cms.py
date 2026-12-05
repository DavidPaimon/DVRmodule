import json

from tests.conftest import CMS, aes_encrypt

URL = f"{CMS}/StandardVehicleAction_list.action"


def test_invalid_action(logged):
    for action in ("foo", "Bad.Action_x", "StandardApiAction_", "a%0AAction_b"):
        r = logged.get(f"/api/cms/{action}")
        assert r.status_code in (400, 404)
    r = logged.get("/api/cms/nope")
    assert r.status_code == 400 and r.json()["code"] == "invalid_action"


def test_no_session(client):
    r = client.get("/api/cms/StandardVehicleAction_list")
    assert r.status_code == 401 and r.json()["code"] == "unauthenticated"


def test_get_passthrough_and_no_jsession_leak(logged, cms):
    route = cms.get(URL).respond(json={"result": 0, "vehicles": [1]})
    r = logged.get("/api/cms/StandardVehicleAction_list?page=2&jsession=EVIL&JSESSION=EVIL2")
    assert r.status_code == 200 and r.json()["vehicles"] == [1]
    req = route.calls.last.request
    assert req.url.params.get_list("jsession") == ["JS1"]
    assert req.url.params["page"] == "2"
    assert req.headers["cookie"] == "JSESSIONID=WEB1"
    assert "EVIL" not in str(req.url)


def test_post_form_and_json_strip_jsession(logged, cms):
    route = cms.post(URL).respond(json={"a": 1})
    assert logged.post(
        "/api/cms/StandardVehicleAction_list", data={"x": "1", "jsession": "EVIL"}
    ).status_code == 200
    body = route.calls.last.request.content.decode()
    assert "x=1" in body and "EVIL" not in body
    assert logged.post(
        "/api/cms/StandardVehicleAction_list", json={"x": 1, "jsession": "EVIL"},
        headers={"X-Body-Encoding": "json"},
    ).status_code == 200
    sent = json.loads(route.calls.last.request.content)
    assert sent == {"x": 1}


def test_post_without_csrf(logged):
    del logged.headers["X-CSRF-Token"]
    r = logged.post("/api/cms/StandardVehicleAction_list", json={})
    assert r.status_code == 403 and r.json()["code"] == "csrf"


def test_get_without_csrf(logged):
    del logged.headers["X-CSRF-Token"]
    r = logged.get("/api/cms/StandardVehicleAction_delete?id=1")
    assert r.status_code == 403 and r.json()["code"] == "csrf"


def test_post_wrong_csrf(logged):
    r = logged.post("/api/cms/StandardVehicleAction_list", json={}, headers={"X-CSRF-Token": "no"})
    assert r.status_code == 403


def test_body_too_large_and_media_type(logged, cms):
    cms.post(URL).respond(json={})
    r = logged.post("/api/cms/StandardVehicleAction_list", content=b"x" * 2000,
                    headers={"content-type": "application/json"})
    assert r.status_code == 413 and r.json()["code"] == "payload_too_large"
    r = logged.post("/api/cms/StandardVehicleAction_list", content=b"abc",
                    headers={"content-type": "text/plain"})
    assert r.status_code == 415


def test_session_expired_upstream(logged, cms):
    for result in (5, 111002):
        cms.get(URL).respond(json={"result": result})
        r = logged.get("/api/cms/StandardVehicleAction_list")
        assert r.status_code == 401 and r.json()["code"] == "session_expired"
        assert 'dvr_session=""' in r.headers["set-cookie"] or "Max-Age=0" in r.headers["set-cookie"]
        # re-login para la siguiente vuelta
        logged.cookies.clear()
        from tests.conftest import mock_login
        mock_login(cms)
        t = logged.post("/api/auth/login", json={"account": "admin", "password": "pw"}).json()
        logged.headers["X-CSRF-Token"] = t["csrfToken"]


def test_cms_error(logged, cms):
    cms.get(URL).respond(json={"result": 7, "message": "bad"})
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.status_code == 422
    assert r.json() == {"code": "cms_error", "message": "bad", "cmsResult": 7}


def test_encrypted_response(logged, cms):
    cms.get(URL).respond(
        json={"result": 0, "encry": 1, "data": aes_encrypt(json.dumps([{"id": 1}]))}
    )
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.json()["data"] == [{"id": 1}]


def test_encrypted_garbage(logged, cms):
    cms.get(URL).respond(json={"encry": 1, "data": "@@@"})
    assert logged.get("/api/cms/StandardVehicleAction_list").status_code == 502


def test_binary_streaming(logged, cms):
    payload = b"\x00\x01" * 10000
    cms.get(URL).respond(
        content=payload,
        headers={"content-type": "application/vnd.ms-excel",
                 "content-disposition": 'attachment; filename="r.xls"'},
    )
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.content == payload
    assert r.headers["content-type"] == "application/vnd.ms-excel"
    assert "r.xls" in r.headers["content-disposition"]


def test_malformed_json(logged, cms):
    cms.get(URL).respond(content=b"{oops", headers={"content-type": "application/json"})
    assert logged.get("/api/cms/StandardVehicleAction_list").status_code == 502


def test_huge_json(logged, cms):
    cms.get(URL).respond(content=b"[" + b"1," * 10000 + b"1]",
                         headers={"content-type": "application/json"})
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.status_code == 502 and r.json()["code"] == "upstream_too_large"


def test_upstream_redirect_not_followed(logged, cms):
    cms.get(URL).respond(302, headers={"location": "https://evil.test/"})
    assert logged.get("/api/cms/StandardVehicleAction_list").status_code == 502


def test_unexpected_error_hides_trace(logged, cms, monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("secret-detail")

    monkeypatch.setattr("app.core.passthrough.decrypt_fields", boom)
    cms.get(URL).respond(json={"a": 1})
    r = logged.get("/api/cms/StandardVehicleAction_list")
    assert r.status_code == 500
    assert r.json() == {"code": "internal_error", "message": "Error interno."}


def test_cors(client):
    r = client.options("/api/health", headers={
        "Origin": "http://front.test", "Access-Control-Request-Method": "GET"})
    assert r.headers["access-control-allow-origin"] == "http://front.test"
    assert r.headers["access-control-allow-credentials"] == "true"
    r = client.get("/api/health", headers={"Origin": "http://evil.test"})
    assert "access-control-allow-origin" not in r.headers
