import pytest

from tests.conftest import CMS

REPORT = f"{CMS}/report/vehicle_list.action"


def test_rest_requires_session(client):
    assert client.get("/api/rest/report/vehicle_list.action").status_code == 401


def test_rest_happy_path_injects_jsession_and_cookie(logged, cms):
    route = cms.get(REPORT).respond(json={"result": 0, "rows": [1]})
    r = logged.get("/api/rest/report/vehicle_list.action?page=2&jsession=EVIL")
    assert r.status_code == 200 and r.json()["rows"] == [1]
    req = route.calls.last.request
    assert req.url.params.get_list("jsession") == ["JS1"]
    assert req.url.params["page"] == "2"
    assert req.headers["cookie"] == "JSESSIONID=WEB1"


def test_rest_post_form_and_json_filter_jsession(logged, cms):
    route = cms.post(f"{CMS}/server/save").respond(json={})
    logged.post("/api/rest/server/save", data={"a": "1", "jsession": "EVIL"})
    assert b"EVIL" not in route.calls.last.request.content
    logged.post("/api/rest/server/save", json={"a": 1, "JSession": "EVIL"})
    assert b"EVIL" not in route.calls.last.request.content


@pytest.mark.parametrize("path", [
    "report/..%2f..%2fetc/passwd", "report/../x", "report/%2e%2e/x", "report/a.action/b",
    "report//x", "report", "1report/x", "report/x.act", "report/x.action.action",
    "report/x%00", "report/x y", "report/x;y", "report/a\\b",
])
def test_rest_invalid_paths_rejected(logged, cms, path):
    route = cms.route(url__startswith=CMS).respond(json={})
    r = logged.get(f"/api/rest/{path}")
    assert r.status_code in (400, 404) and not route.called


def test_rest_prefix_not_allowed(logged, cms):
    route = cms.route(url__startswith=CMS).respond(json={})
    r = logged.get("/api/rest/StandardApiAction_login/x")
    assert r.status_code == 403 and r.json()["code"] == "path_not_allowed"
    assert not route.called


def test_rest_extra_prefix(make_logged, cms):
    c = make_logged(extra_allowed_rest_prefixes=["nuevo"])
    cms.get(f"{CMS}/nuevo/x").respond(json={})
    assert c.get("/api/rest/nuevo/x").status_code == 200


def test_rest_csrf_required_on_get_and_post(logged, cms):
    cms.route(url__startswith=CMS).respond(json={})
    del logged.headers["X-CSRF-Token"]
    assert logged.get("/api/rest/report/x").json()["code"] == "csrf"
    assert logged.post("/api/rest/report/x").json()["code"] == "csrf"


def test_rest_cms_error_session_and_encry(logged, cms):
    route = cms.get(REPORT).respond(json={"result": 9, "message": "mal"})
    r = logged.get("/api/rest/report/vehicle_list.action")
    assert r.status_code == 422 and r.json()["cmsResult"] == 9
    route.respond(json={"result": 5})
    assert logged.get("/api/rest/report/vehicle_list.action").status_code == 401


def test_rest_non_json_hardened(logged, cms):
    cms.get(REPORT).respond(
        content=b"<svg onload=alert(1)>", headers={"content-type": "image/svg+xml"}
    )
    r = logged.get("/api/rest/report/vehicle_list.action")
    assert "sandbox" in r.headers["content-security-policy"]
    assert "attachment" in r.headers["content-disposition"]


def test_rest_body_limit_and_unsupported_type(logged, cms):
    cms.route(url__startswith=CMS).respond(json={})
    assert logged.post("/api/rest/report/x", content=b"x" * 2000).status_code == 413
    r = logged.post("/api/rest/report/x", content=b"x", headers={"content-type": "text/plain"})
    assert r.status_code == 415


def test_rest_exact_path_allowed_and_siblings_denied(logged, cms):
    url = f"{CMS}/808gps/SafeReportPushController_getSafeReportPushConfig.action"
    route = cms.get(url).respond(json={"result": 0, "responseMap": {"day": "08"}})
    ok = logged.get("/api/rest/808gps/SafeReportPushController_getSafeReportPushConfig.action")
    assert ok.status_code == 200 and route.called
    assert logged.get("/api/rest/808gps/Otra.action").status_code in (400, 403)
