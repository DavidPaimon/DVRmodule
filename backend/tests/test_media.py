import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.routers import auth, health, media
from app.routers import cms as cms_router
from tests.conftest import CMS, make_settings


@pytest.fixture
def client(cms):
    routers = (health.router, auth.router, cms_router.router, media.router)
    app = create_app(make_settings(), routers=routers)
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


STREAM = "https://cms.test:6604"
LOOKUP = "https://cms.test:6605"
STORAGE = "https://cms.test:6611"

PLAYLIST = (
    "#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXT-X-MAP:URI=\"init.mp4?jsession=EVIL\"\n"
    "#EXTINF:2,\nseg1.ts?jsession=EVIL&x=1\n#EXTINF:2,\n/hls/1_dev1_0_1/seg2.ts\n"
)


def test_requires_session(client):
    for path in ("/api/media/live?devIdno=a", "/api/media/flv?devIdno=a",
                 "/api/media/hls/playlist?devIdno=a", "/api/media/image?devIdno=a&path=x&length=1"):
        r = client.get(path)
        assert r.status_code == 401 and r.json()["code"] == "unauthenticated"


def test_live_hls_ok_no_jsession(logged, cms):
    route = cms.get(f"{LOOKUP}/3/1").respond(json={"result": 0, "server": {"clientIp": "10.0.0.1"}})
    r = logged.get("/api/media/live?devIdno=dev1&channel=0&stream=1")
    assert r.status_code == 200
    body = r.json()
    assert body["type"] == "hls" and body["url"].startswith("/api/media/hls/playlist?")
    assert "JS1" not in r.text and "10.0.0.1" not in r.text
    assert route.calls.last.request.url.params["jsession"] == "JS1"


def test_live_offline_and_invalid(logged, cms):
    cms.get(f"{LOOKUP}/3/1").respond(json={"cmsserver": 1, "message": "x", "result": 45})
    r = logged.get("/api/media/live?devIdno=dev1")
    assert r.status_code == 422 and r.json()["code"] == "device_unavailable"
    for bad in ("devIdno=a%20b", "devIdno=a&channel=99", "devIdno=a&stream=5",
                "devIdno=a&format=rtmp", "devIdno=../x"):
        r = logged.get(f"/api/media/live?{bad}")
        assert r.status_code in (400, 404), bad
        assert r.json()["code"] in ("invalid_input", "not_found")


def test_hls_playlist_rewrite(logged, cms):
    route = cms.get(f"{STREAM}/hls/1_dev1_0_1.m3u8").respond(
        text=PLAYLIST, headers={"content-type": "application/vnd.apple.mpegurl"}
    )
    r = logged.get("/api/media/hls/playlist?devIdno=dev1&channel=0&stream=1")
    assert r.status_code == 200
    assert route.calls.last.request.url.params["jsession"] == "JS1"
    assert "EVIL" not in r.text and "JS1" not in r.text
    assert "https://cms.test" not in r.text
    assert "/api/media/hls/file?path=%2Fhls%2Fseg1.ts&q=x%3D1" in r.text
    assert "path=%2Fhls%2F1_dev1_0_1%2Fseg2.ts" in r.text
    assert 'URI="/api/media/hls/file?path=%2Fhls%2Finit.mp4"' in r.text


def test_hls_playlist_foreign_host_rejected(logged, cms):
    cms.get(f"{STREAM}/hls/1_dev1_0_1.m3u8").respond(
        text="#EXTM3U\n#EXTINF:2,\nhttp://evil.test/hls/a.ts\n"
    )
    r = logged.get("/api/media/hls/playlist?devIdno=dev1")
    assert r.status_code == 502 and r.json()["code"] == "upstream_invalid_response"


def test_hls_file_whitelist_and_stream(logged, cms):
    route = cms.get(f"{STREAM}/hls/a/seg.ts").respond(content=b"TSDATA")
    r = logged.get("/api/media/hls/file?path=/hls/a/seg.ts&q=x%3D1")
    assert r.status_code == 200 and r.content == b"TSDATA"
    assert route.calls.last.request.url.params["jsession"] == "JS1"
    for bad in ("/etc/passwd", "/hls/../3/64.ts", "/hls/a.exe", "/3/3", "//evil.test/hls/a.ts"):
        r = logged.get("/api/media/hls/file", params={"path": bad})
        assert r.status_code == 400, bad
    r = logged.get("/api/media/hls/file", params={"path": "/hls/a.ts", "q": "a=b;c"})
    assert r.status_code == 400


def test_flv_stream_and_params(logged, cms):
    route = cms.get(f"{STREAM}/3/3").respond(
        content=b"FLV" * 100, headers={"content-type": "video/x-flv"}
    )
    r = logged.get("/api/media/flv?devIdno=dev1&channel=2&stream=0")
    assert r.status_code == 200 and r.content == b"FLV" * 100
    assert r.headers["content-type"] == "video/x-flv"
    p = route.calls.last.request.url.params
    assert (p["AVType"], p["DevIDNO"], p["Channel"], p["Stream"], p["jsession"]) == (
        "1", "dev1", "2", "0", "JS1")
    logged.get("/api/media/flv?devIdno=dev1&channel=-1&avType=2")
    assert route.calls.last.request.url.params["Channel"] == "98"
    assert "Stream" not in route.calls.last.request.url.params


def test_flv_upstream_json_error(logged, cms):
    cms.get(f"{STREAM}/3/3").respond(json={"result": 5})
    r = logged.get("/api/media/flv?devIdno=dev1")
    assert r.status_code == 401 and r.json()["code"] == "session_expired"


def test_flv_upstream_json_cms_error(logged, cms):
    cms.get(f"{STREAM}/3/3").respond(json={"result": 45})
    r = logged.get("/api/media/flv?devIdno=dev1")
    assert r.status_code == 422 and r.json()["code"] == "cms_error"


def test_upstream_errors(logged, cms):
    cms.get(f"{STREAM}/3/3").respond(404)
    assert logged.get("/api/media/flv?devIdno=d").json()["code"] == "not_found"
    cms.get(f"{STREAM}/3/3").mock(side_effect=httpx.ConnectError("x"))
    r = logged.get("/api/media/flv?devIdno=d")
    assert r.status_code == 502 and r.json()["code"] == "upstream_unavailable"
    cms.get(f"{STREAM}/3/3").mock(side_effect=httpx.ReadTimeout("x"))
    assert logged.get("/api/media/flv?devIdno=d").status_code == 504
    cms.get(f"{STREAM}/3/3").respond(302, headers={"location": "http://evil.test/"})
    assert logged.get("/api/media/flv?devIdno=d").status_code == 502


def test_playback_range(logged, cms):
    route = cms.get(f"{STREAM}/3/5").respond(
        206, content=b"abcd",
        headers={"content-type": "video/x-flv", "content-range": "bytes 0-3/10",
                 "accept-ranges": "bytes"},
    )
    r = logged.get(
        "/api/media/playback?devIdno=d&file=/mnt/a/b.mp4&loc=1&svr=2&chn=1&beg=10&end=20",
        headers={"Range": "bytes=0-3"},
    )
    assert r.status_code == 206 and r.content == b"abcd"
    assert r.headers["content-range"] == "bytes 0-3/10"
    req = route.calls.last.request
    assert req.headers["range"] == "bytes=0-3"
    p = req.url.params
    assert p["DownType"] == "5" and p["PLAYFILE"] == "/mnt/a/b.mp4" and p["jsession"] == "JS1"
    r = logged.get("/api/media/playback?devIdno=d&file=/a/../b", headers={})
    assert r.status_code == 400
    r = logged.get("/api/media/playback?devIdno=d&file=/a", headers={"Range": "evil"})
    assert r.status_code == 416


def test_files_query(logged, cms):
    route = cms.get(f"{STREAM}/3/5").respond(json={"result": 0, "files": [{"file": "x"}]})
    r = logged.get("/api/media/files?devIdno=d&year=26&mon=12&day=4&beg=0&end=86399")
    assert r.status_code == 200 and r.json()["files"][0]["file"] == "x"
    p = route.calls.last.request.url.params
    assert p["DownType"] == "2" and p["YEAR"] == "26" and p["jsession"] == "JS1"
    assert logged.get("/api/media/files?devIdno=d&year=2026&mon=12&day=4").status_code == 400
    cms.get(f"{STREAM}/3/5").respond(json={"result": 3})
    r = logged.get("/api/media/files?devIdno=d&year=26&mon=12&day=4")
    assert r.status_code == 422 and r.json()["cmsResult"] == 3


def test_download_headers_and_limits(logged, cms):
    route = cms.get(f"{STREAM}/3/5").respond(
        content=b"x" * 10, headers={"content-type": "video/mp4", "content-length": "10"}
    )
    r = logged.get("/api/media/download?devIdno=d&path=/a/b.mp4&length=10&name=../a b\".mp4")
    assert r.status_code == 200 and len(r.content) == 10
    cd = r.headers["content-disposition"]
    assert cd.startswith('attachment; filename="') and "/" not in cd and ".." not in cd
    p = route.calls.last.request.url.params
    assert p["DownType"] == "3" and p["FLENGTH"] == "10"
    assert logged.get("/api/media/download?devIdno=d&path=../x&length=1").status_code == 400


def test_download_too_large(logged, cms):
    big = str(3 * 1024 * 1024 * 1024)
    cms.get(f"{STREAM}/3/5").respond(content=b"x", headers={"content-length": big})
    r = logged.get("/api/media/download?devIdno=d&path=/a.mp4&length=1")
    assert r.status_code in (413, 502)


def test_image_storage_and_type(logged, cms):
    route = cms.get(f"{STORAGE}/3/5").respond(
        content=b"\xff\xd8", headers={"content-type": "application/octet-stream"}
    )
    r = logged.get("/api/media/image?devIdno=d&path=/p/a.picfile&length=2&offset=5")
    assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg"
    p = route.calls.last.request.url.params
    assert p["Type"] == "3" and p["FOFFSET"] == "5" and p["jsession"] == "JS1"


def test_alarm_image(logged, cms):
    route = cms.get(f"{CMS}/MobileAction_imageName.action").respond(
        content=b"\xff\xd8", headers={"content-type": "image/jpeg"}
    )
    r = logged.get("/api/media/alarm-image?path=/a b/x.picfile&length=2&offset=0")
    assert r.status_code == 200 and r.content == b"\xff\xd8"
    req = route.calls.last.request
    assert req.url.params["jsession"] == "JS1" and req.headers["cookie"] == "JSESSIONID=WEB1"


def test_stream_slot_limit_and_release(cms):
    from fastapi.testclient import TestClient

    from app.main import create_app
    from app.routers import auth, health, media
    from tests.conftest import make_settings, mock_login

    with TestClient(create_app(
        make_settings(media_max_streams_per_session=1),
        routers=(health.router, auth.router, media.router),
    )) as c:
        mock_login(cms)
        r = c.post("/api/auth/login", json={"account": "a", "password": "p"})
        c.headers["X-CSRF-Token"] = r.json()["csrfToken"]
        cms.get(f"{STREAM}/3/3").respond(content=b"x")
        for _ in range(3):  # se libera el cupo al terminar cada stream
            assert c.get("/api/media/flv?devIdno=d").status_code == 200
        slots = c.app.state.media_slots
        slots[f"JS1:{media.sid_of(c.cookies['dvr_session'].strip('"'))}"] = 1
        r = c.get("/api/media/flv?devIdno=d")
        assert r.status_code == 429 and r.json()["code"] == "too_many_streams"


BAD_PATHS = ["/etc/passwd", "%2e%2e%2f%2e%2e%2fetc/x.jpg", "C:\\Windows\\x.jpg", "//host/x.jpg",
             "\\\\host\\x.jpg", "/a/../x.jpg", "/a/x.txt", "/a/x.jpg%00.txt", "/x.php"]


@pytest.mark.parametrize("bad", BAD_PATHS)
def test_path_negative_cases(logged, cms, bad):
    from urllib.parse import quote

    q = quote(bad, safe="")
    for url in (f"/api/media/alarm-image?path={q}&length=1",
                f"/api/media/image?devIdno=d&path={q}&length=1",
                f"/api/media/download?devIdno=d&path={q}&length=1"):
        assert logged.get(url).status_code == 400, url


def test_path_real_forms_ok(logged, cms):
    cms.get(f"{STORAGE}/3/5").respond(content=b"x", headers={"content-type": "image/png"})
    for good in ("\\gStorage\\STOMEDIA\\2017-10-23\\a.picfile", "/p/a.picfile-5-20",
                 "H20100628-083724P2N2P0.mp4"):
        from urllib.parse import quote

        r = logged.get(f"/api/media/image?devIdno=d&path={quote(good, safe='')}&length=1")
        assert r.status_code == 200, good


def test_image_type_allowlist_and_csp(logged, cms):
    cms.get(f"{CMS}/MobileAction_imageName.action").respond(
        content=b"<svg/>", headers={"content-type": "image/svg+xml"}
    )
    r = logged.get("/api/media/alarm-image?path=/a/x.picfile&length=2")
    assert r.headers["content-type"] == "image/jpeg"
    assert r.headers["content-security-policy"] == "sandbox; default-src 'none'"
    assert media._as_image("image/PNG; x=1") == "image/png"
    assert media._as_image("text/html") == "image/jpeg"


def test_range_single_only(logged, cms):
    cms.get(f"{STREAM}/3/5").respond(206, content=b"a", headers={"content-type": "video/x-flv"})
    r = logged.get("/api/media/playback?devIdno=d&file=/a", headers={"Range": "bytes=0-1,5-9"})
    assert r.status_code == 416


def test_body_aborts_over_limit():
    import asyncio

    class Resp:
        async def aiter_raw(self):
            yield b"abc"
            yield b"def"

        async def aclose(self):
            pass

    released = []

    async def run():
        out = []
        async for c in media._body(Resp(), lambda: released.append(1), limit=4):
            out.append(c)

    with pytest.raises(media._Aborted):
        asyncio.run(run())
    assert released


def test_lookup_cache_and_rate_limit(cms):
    from app.routers import auth, health
    from tests.conftest import mock_login

    with TestClient(create_app(
        make_settings(media_lookup_rate_per_minute=2),
        routers=(health.router, auth.router, media.router),
    )) as c:
        mock_login(cms)
        c.post("/api/auth/login", json={"account": "a", "password": "p"})
        route = cms.get(f"{LOOKUP}/3/1").respond(json={"result": 0})
        for _ in range(3):  # misma clave: caché, una sola llamada
            assert c.get("/api/media/lookup?devIdno=d1").status_code == 200
        assert route.call_count == 1
        assert c.get("/api/media/lookup?devIdno=d2").status_code == 200
        r = c.get("/api/media/lookup?devIdno=d3")
        assert r.status_code == 429 and r.json()["code"] == "rate_limited"


def test_global_stream_cap(cms):
    from app.routers import auth, health
    from tests.conftest import mock_login

    with TestClient(create_app(
        make_settings(media_max_streams_total=1),
        routers=(health.router, auth.router, media.router),
    )) as c:
        mock_login(cms)
        c.post("/api/auth/login", json={"account": "a", "password": "p"})
        c.app.state.media_slots = {"otro:x": 1}
        assert c.get("/api/media/flv?devIdno=d").status_code == 429


def test_hls_query_key_allowlist(logged, cms):
    assert logged.get("/api/media/hls/file?path=/hls/a.ts&q=evil%3D1").status_code == 400
