import json
from urllib.parse import parse_qsl

import pytest

from tests.conftest import CMS

CMS_URL = f"{CMS}/StandardVehicleAction_list.action"
API = "/api/cms/StandardVehicleAction_list"
REST_URL = f"{CMS}/server/save"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 100
PDF = b"%PDF-1.4\n" + b"0" * 100
JPG = b"\xff\xd8\xff\xe0" + b"0" * 100


def upload(client, name="a.png", data=PNG, mime="image/png", url=API, fields=None, **kw):
    return client.post(url, files=[("file", (name, data, mime))], data=fields or {}, **kw)


@pytest.mark.parametrize("name,data,mime,fmime", [
    ("a.png", PNG, "image/png", "image/png"),
    ("a.JPG", JPG, "image/jpeg", "image/jpeg"),
    ("a.pdf", PDF, "application/pdf", "application/pdf"),
    ("a.txt", b"hola\n", "text/plain", "text/plain"),
    ("a.doc", b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1xx", "application/msword", "application/msword"),
    ("a.docx", b"PK\x03\x04xx", "application/vnd.openxmlformats-officedocument."
     "wordprocessingml.document", "application/vnd.openxmlformats-officedocument."
     "wordprocessingml.document"),
])
def test_valid_upload_forwarded(logged, cms, name, data, mime, fmime):
    route = cms.post(CMS_URL).respond(json={"result": 0})
    r = upload(logged, name, data, mime, fields={"title": "x", "jsession": "EVIL"})
    assert r.status_code == 200, r.text
    req = route.calls.last.request
    body = req.content
    assert req.headers["content-type"].startswith("multipart/form-data")
    assert data in body and fmime.encode() in body and b'name="title"' in body
    assert b"EVIL" not in body
    assert req.url.params.get_list("jsession") == ["JS1"]


def test_upload_through_rest(logged, cms):
    route = cms.post(REST_URL).respond(json={"result": 0})
    assert upload(logged, url="/api/rest/server/save").status_code == 200
    assert PNG in route.calls.last.request.content


def test_filename_sanitized(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    r = upload(logged, name="../../etc/pa ss;wd.php.png")
    assert r.status_code == 200
    body = route.calls.last.request.content
    assert b".." not in body.split(b"filename=")[1].split(b"\r\n")[0]
    assert b"/" not in body.split(b"filename=")[1].split(b"\r\n")[0]
    assert b'filename="pa_ss_wd_php.png"' in body


@pytest.mark.parametrize("name", ["a.php", "a.exe", "a.png.php", "noext", ".png.html", "a.svg"])
def test_extension_rejected(logged, cms, name):
    route = cms.post(CMS_URL).respond(json={})
    r = upload(logged, name=name)
    assert r.status_code == 415 and r.json()["code"] == "unsupported_file_type"
    assert not route.called


def test_mime_rejected(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    r = upload(logged, "a.png", PNG, "text/html")
    assert r.status_code == 415 and not route.called


@pytest.mark.parametrize("name,data,mime", [
    ("a.png", b"<html>x</html>", "image/png"),
    ("a.jpg", PNG, "image/jpeg"),
    ("a.pdf", b"MZ\x90\x00", "application/pdf"),
    ("a.docx", b"MZ", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ("a.txt", b"abc\x00\x01bin", "text/plain"),
])
def test_magic_mismatch_rejected(logged, cms, name, data, mime):
    route = cms.post(CMS_URL).respond(json={})
    r = upload(logged, name, data, mime)
    assert r.status_code == 415 and r.json()["code"] == "unsupported_file_type"
    assert not route.called


def test_too_large(make_logged, cms):
    c = make_logged(max_upload_bytes=2048)
    route = cms.post(CMS_URL).respond(json={})
    r = upload(c, data=PNG + b"0" * 70_000)
    assert r.status_code == 413 and r.json()["code"] == "payload_too_large"
    assert not route.called


def test_too_large_chunked(make_logged, cms):
    c = make_logged(max_upload_bytes=2048)
    route = cms.post(CMS_URL).respond(json={})
    body = (b"--b\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.png\"\r\n"
            b"Content-Type: image/png\r\n\r\n" + PNG + b"0" * 200_000 + b"\r\n--b--\r\n")
    r = c.post(API, content=(body[i:i + 4096] for i in range(0, len(body), 4096)), headers={
        "content-type": "multipart/form-data; boundary=b"})
    assert r.status_code == 413 and not route.called


def test_big_upload_within_limit_ok_but_json_limit_separate(logged, cms):
    # JSON limit in tests is 1000 bytes; upload (default 10 MiB) must pass beyond it
    route = cms.post(CMS_URL).respond(json={})
    assert upload(logged, data=PNG + b"0" * 5000).status_code == 200
    assert logged.post(API, json={"x": "y" * 2000}).status_code == 413
    assert route.call_count == 1


def test_too_many_parts(make_logged, cms):
    c = make_logged(max_upload_parts=2)
    route = cms.post(CMS_URL).respond(json={})
    files = [("f", (f"a{i}.png", PNG, "image/png")) for i in range(3)]
    r = c.post(API, files=files)
    assert r.status_code == 400 and not route.called
    r = c.post(API, files=[("f", ("a.png", PNG, "image/png"))], data={"a": "1", "b": "2"})
    assert r.status_code == 400 and r.json()["code"] == "too_many_parts"
    assert not route.called


def test_bad_field_name(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    r = logged.post(API, files=[("../x", ("a.png", PNG, "image/png"))])
    assert r.status_code == 400 and not route.called


def test_upload_malformed_multipart(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    r = logged.post(API, content=b"garbage", headers={"content-type": "multipart/form-data"})
    assert r.status_code == 400 and not route.called


def test_upload_without_csrf(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    del logged.headers["X-CSRF-Token"]
    r = upload(logged)
    assert r.status_code == 403 and r.json()["code"] == "csrf" and not route.called


def test_upload_requires_session(client):
    assert upload(client).status_code in (401, 403)


def test_upload_disallowed_action(logged, cms):
    route = cms.route(url__startswith=CMS).respond(json={})
    r = upload(logged, url="/api/cms/StandardFooAction_x")
    assert r.status_code == 403 and not route.called


def test_upload_upstream_down(logged, cms):
    import httpx

    cms.post(CMS_URL).mock(side_effect=httpx.ConnectError("x"))
    assert upload(logged).status_code == 502


# --- X-Body-Encoding ---

NESTED = {
    "name": "n", "n": 3, "ok": True, "off": False, "none": None,
    "ids": [1, 2], "user": {"a": "x", "b": {"c": 1}},
    "items": [{"k": "a"}, {"k": "b", "tags": ["t1", "t2"]}], "jsession": "EVIL",
}


def pairs(route):
    return parse_qsl(route.calls.last.request.content.decode(), keep_blank_values=True)


def test_default_is_form_flattened(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    assert logged.post(API, json=NESTED).status_code == 200
    req = route.calls.last.request
    assert req.headers["content-type"] == "application/x-www-form-urlencoded"
    assert pairs(route) == [
        ("name", "n"), ("n", "3"), ("ok", "true"), ("off", "false"),
        ("ids", "1"), ("ids", "2"), ("user.a", "x"), ("user.b.c", "1"),
        ("items[0].k", "a"), ("items[1].k", "b"),
        ("items[1].tags", "t1"), ("items[1].tags", "t2"),
    ]


def test_explicit_form_on_rest(logged, cms):
    route = cms.post(REST_URL).respond(json={})
    logged.post("/api/rest/server/save", json={"a": [1]}, headers={"X-Body-Encoding": "form"})
    assert pairs(route) == [("a", "1")]


def test_json_mode(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    logged.post(API, json=NESTED, headers={"X-Body-Encoding": "json"})
    req = route.calls.last.request
    assert req.headers["content-type"] == "application/json"
    sent = json.loads(req.content)
    assert sent["user"] == {"a": "x", "b": {"c": 1}} and "jsession" not in sent


def test_json_field_mode(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    logged.post(API, json=NESTED, headers={"X-Body-Encoding": "JSON-Field"})
    (key, value), = pairs(route)
    assert key == "json" and "EVIL" not in value
    assert json.loads(value)["items"][1]["tags"] == ["t1", "t2"]


def test_json_field_accepts_list_but_form_rejects(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    r = logged.post(API, json=[1, 2], headers={"X-Body-Encoding": "json-field"})
    assert r.status_code == 200 and pairs(route) == [("json", "[1,2]")]
    r = logged.post(API, json=[1, 2])
    assert r.status_code == 400 and r.json()["code"] == "invalid_body"


def test_invalid_encoding_header(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    r = logged.post(API, json={}, headers={"X-Body-Encoding": "xml"})
    assert r.status_code == 400 and r.json()["code"] == "invalid_body_encoding"
    assert not route.called


def test_default_encoding_configurable(make_logged, cms):
    c = make_logged(default_body_encoding="json-field")
    route = cms.post(CMS_URL).respond(json={})
    c.post(API, json={"a": 1})
    assert pairs(route) == [("json", '{"a":1}')]


def test_form_too_deep_rejected(logged, cms):
    deep: dict = {}
    cur = deep
    for _ in range(12):
        cur["a"] = {}
        cur = cur["a"]
    r = logged.post(API, json=deep)
    assert r.status_code == 400 and r.json()["code"] == "invalid_body"


def test_client_form_body_untouched(logged, cms):
    route = cms.post(CMS_URL).respond(json={})
    logged.post(API, data={"x": "1"}, headers={"X-Body-Encoding": "json-field"})
    assert pairs(route) == [("x", "1")]


def test_cors_allows_body_encoding_header(client):
    r = client.options("/api/cms/x", headers={
        "Origin": "http://front.test", "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "x-body-encoding"})
    assert "x-body-encoding" in r.headers["access-control-allow-headers"].lower()


@pytest.mark.parametrize("action", ["StandardFooAcction_x", "StandardUpgradeSuBiao_x"])
def test_action_regex_variants_still_need_allowlist(logged, cms, action):
    route = cms.route(url__startswith=CMS).respond(json={})
    r = logged.get(f"/api/cms/{action}")
    assert r.status_code == 403 and r.json()["code"] == "action_not_allowed"
    assert not route.called


def test_extra_action_acction_and_common_prefix(make_logged, cms):
    c = make_logged(extra_allowed_actions=["StandardFooAcction_x"])
    cms.get(f"{CMS}/StandardFooAcction_x.action").respond(json={})
    cms.get(f"{CMS}/common/y").respond(json={})
    assert c.get("/api/cms/StandardFooAcction_x").status_code == 200
    assert c.get("/api/rest/common/y").status_code == 200
