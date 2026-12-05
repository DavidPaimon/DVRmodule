import json

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from tests.conftest import CMS, make_settings

SERVERS = f"{CMS}/StandardLoginAction_getGateStoServer.action"


def server(ip="cms.test", port=6603):
    return {"clientIp": ip, "lanip": "10.0.0.5", "clientIp2": "", "clientIp3": "",
            "clientPort": port}


def servers_body(**over):
    body = {
        "result": 0,
        "gatewayServer": [server(port=6603)], "storageServer": [server(port=6611)],
        "userServer": server(port=6605), "loginServer": server(port=6605),
    }
    return {**body, **over}


@pytest.fixture
def gw(logged, cms):
    logged.servers = cms.get(SERVERS).respond(json=servers_body())
    return logged


def test_requires_session_and_csrf(cms, logged):
    assert TestClient(create_app(make_settings())).get("/api/gw/gateway/2/9").status_code == 401
    del logged.headers["X-CSRF-Token"]
    assert logged.get("/api/gw/gateway/2/9").json()["code"] == "csrf"


def test_happy_path_resolves_host_and_injects_jsession(gw, cms):
    cmd = cms.post("http://cms.test:6603/2/9").respond(json={"result": 0, "ok": 1})
    r = gw.post("/api/gw/gateway/2/9?DevIDNO=D1&jsession=EVIL", json={"a": 1, "jsession": "EVIL"})
    assert r.status_code == 200 and r.json()["ok"] == 1
    req = cmd.calls.last.request
    assert req.url.params.get_list("jsession") == ["JS1"]
    assert req.url.params["DevIDNO"] == "D1"
    assert json.loads(req.content) == {"a": 1}
    assert "cookie" not in req.headers


def test_each_target_uses_its_server(make_logged, cms):
    gw = make_logged(extra_allowed_gw=["storage/2/124"])
    cms.get(SERVERS).respond(json=servers_body())
    for target, port, path in (("storage", 6611, "2/124"), ("user", 6605, "2/5")):
        route = cms.get(f"http://cms.test:{port}/{path}").respond(json={})
        gw.get(f"/api/gw/{target}/{path}")
        assert route.called


def test_servers_cached_per_session(gw, cms):
    cms.get("http://cms.test:6603/2/9").respond(json={})
    gw.get("/api/gw/gateway/2/9")
    gw.get("/api/gw/gateway/2/9")
    assert sum(c.request.url.path.endswith("getGateStoServer.action") for c in cms.calls) == 1


@pytest.mark.parametrize("path", [
    "gateway/2/999", "gateway/9/9", "storage/2/9", "user/2/9", "login/2/5",
])
def test_triplet_not_allowed(gw, cms, path):
    r = gw.get(f"/api/gw/{path}")
    assert r.status_code == 403 and r.json()["code"] == "command_not_allowed"
    assert not any("getGateStoServer" in str(c.request.url) for c in cms.calls)


@pytest.mark.parametrize("path", [
    "evil/2/9", "gateway/x/9", "gateway/2/-1", "gateway/2/9.5", "gateway/٢/9",
    "gateway/2/1234567", "gateway/2/%2e%2e",
])
def test_invalid_shape(gw, path):
    assert gw.get(f"/api/gw/{path}").status_code in (400, 404)


def test_leading_zeros_normalized_to_allowlist(gw, cms):
    cms.get("http://cms.test:6603/2/9").respond(json={})
    assert gw.get("/api/gw/gateway/02/009").status_code == 200


def test_extra_allowed_gw(make_logged, cms):
    c = make_logged(extra_allowed_gw=["storage/3/5"])
    cms.get(SERVERS).respond(json=servers_body())
    cms.get("http://cms.test:6611/3/5").respond(json={})
    assert c.get("/api/gw/storage/3/5").status_code == 200


def test_poisoned_host_rejected_without_calling_it(gw, cms):
    gw.servers.respond(json=servers_body(
        gatewayServer=[server(ip="evil.example", port=80)]
    ))
    evil = cms.route(host="evil.example").respond(json={})
    r = gw.get("/api/gw/gateway/2/9")
    assert r.status_code == 502 and r.json()["code"] == "gateway_host_not_allowed"
    assert not evil.called


def test_internal_ip_rejected_unless_allowed(gw, cms):
    gw.servers.respond(json=servers_body(
        userServer={"clientIp": "169.254.169.254", "lanip": "127.0.0.1", "clientPort": 80}
    ))
    assert gw.get("/api/gw/user/2/5").json()["code"] == "gateway_host_not_allowed"


def test_allowed_hosts_picks_candidate_in_list(make_logged, cms):
    c = make_logged(cms_allowed_hosts=["200.1.1.1"])
    cms.get(SERVERS).respond(json=servers_body(
        gatewayServer=[{"clientIp": "evil.example", "clientIp2": "200.1.1.1",
                        "clientPort": "6603"}]
    ))
    route = cms.get("http://200.1.1.1:6603/2/9").respond(json={})
    assert c.get("/api/gw/gateway/2/9").status_code == 200 and route.called


@pytest.mark.parametrize("body", [
    [], "x", {"gatewayServer": []}, {"gatewayServer": [1]},
    {"gatewayServer": [{"clientIp": "cms.test"}]},
    {"gatewayServer": [{"clientIp": "cms.test", "clientPort": 99999}]},
    {"gatewayServer": [{"clientIp": "cms.test", "clientPort": True}]},
    {"gatewayServer": [{"clientIp": "bad host!", "clientPort": 80}]},
    {"gatewayServer": "cms.test"},
])
def test_malformed_get_gate_sto_server(gw, cms, body):
    gw.servers.respond(json=body)
    r = gw.get("/api/gw/gateway/2/9")
    assert r.status_code == 502
    assert r.json()["code"] in ("upstream_invalid_response", "gateway_host_not_allowed")


def test_get_gate_sto_server_not_json_and_session_expired(gw, cms):
    gw.servers.respond(text="nope")
    assert gw.get("/api/gw/gateway/2/9").json()["code"] == "upstream_invalid_response"
    gw.servers.respond(json={"result": 5})
    assert gw.get("/api/gw/gateway/2/9").status_code == 401


def test_https_scheme_and_port_map(make_logged, cms):
    c = make_logged(
        cms_gw_scheme="https", cms_https_port_map="6603:16603;6604:16604",
        extra_allowed_gw=["storage/2/124"],
    )
    cms.get(SERVERS).respond(json=servers_body())
    route = cms.get("https://cms.test:16603/2/9").respond(json={})
    assert c.get("/api/gw/gateway/2/9").status_code == 200 and route.called
    route = cms.get("https://cms.test:6611/2/124").respond(json={})  # sin mapa: igual
    c.get("/api/gw/storage/2/124")
    assert route.called


def test_upstream_errors_normalized(gw, cms):
    route = cms.get("http://cms.test:6603/2/9").respond(500)
    assert gw.get("/api/gw/gateway/2/9").json()["code"] == "upstream_unavailable"
    route.respond(json={"result": 7, "message": "x"})
    r = gw.get("/api/gw/gateway/2/9")
    assert r.status_code == 422 and r.json()["cmsResult"] == 7


def test_audit_log_has_context_and_no_secrets(gw, cms, log_stream):
    cms.post("http://cms.test:6603/2/9").respond(json={"result": 0})
    gw.post("/api/gw/gateway/2/9?DevIDNO=D1", json={"password": "SECRETPW"})
    out = log_stream.getvalue()
    line = next(
        json.loads(x) for x in out.splitlines() if '"dvr.audit"' in x
    )
    assert line["account"] == "admin" and line["target"] == "gateway"
    assert (line["group"], line["code"], line["dev_idno"], line["result"]) == (2, 9, "D1", "ok")
    assert "duration_ms" in line
    assert "JS1" not in out and "SECRETPW" not in out and "WEB1" not in out


def test_json_body_forwarded_with_form_content_type(gw, cms):
    cmd = cms.post("http://cms.test:6603/2/9").respond(json={"result": 0})
    gw.post("/api/gw/gateway/2/9", json={"a": "ñ"})
    req = cmd.calls.last.request
    assert req.headers["content-type"] == "application/x-www-form-urlencoded; charset=UTF-8"
    assert json.loads(req.content) == {"a": "ñ"}


def test_body_content_type_configurable(make_logged, cms):
    gw = make_logged(cms_gw_body_content_type="application/json")
    cms.get(SERVERS).respond(json=servers_body())
    cmd = cms.post("http://cms.test:6603/2/9").respond(json={"result": 0})
    gw.post("/api/gw/gateway/2/9", json={"a": 1})
    assert cmd.calls.last.request.headers["content-type"] == "application/json"
