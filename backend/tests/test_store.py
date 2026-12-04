import asyncio

import fakeredis
import pytest
from fakeredis import FakeServer
from fastapi.testclient import TestClient

from app.core.store import MemoryStore, RedisStore, StoreUnavailable
from app.main import create_app
from tests.conftest import CMS, make_settings, mock_login

LOGIN = {"account": "admin", "password": "pw"}


def fake_redis(server: FakeServer) -> RedisStore:
    return RedisStore(fakeredis.FakeAsyncRedis(server=server, decode_responses=True))


@pytest.fixture(params=["memory", "redis"])
def store(request):
    return MemoryStore() if request.param == "memory" else fake_redis(FakeServer())


async def test_store_get_set_delete_ttl(store):
    await store.set("k", "v", 1)
    assert await store.get("k") == "v"
    await store.delete("k", "absent")
    assert await store.get("k") is None
    await store.set("t", "v", 1)
    await asyncio.sleep(1.1)
    assert await store.get("t") is None


async def test_store_incr_window_is_atomic_and_fixed(store):
    results = await asyncio.gather(*(store.incr_window("c", 5) for _ in range(20)))
    assert sorted(c for c, _ in results) == list(range(1, 21))
    count, ttl = await store.incr_window("c", 5)
    assert count == 21 and 1 <= ttl <= 6
    await store.delete("c")
    assert (await store.incr_window("c", 5))[0] == 1


async def test_redis_down_raises_store_unavailable():
    server = FakeServer()
    store = fake_redis(server)
    server.connected = False
    for call in (store.get("k"), store.set("k", "v", 1), store.delete("k"),
                 store.incr_window("k", 1), store.ping()):
        with pytest.raises(StoreUnavailable):
            await call


def redis_app(server, **kw):
    return create_app(make_settings(**kw), fake_redis(server))


def test_state_shared_between_instances(cms):
    """Dos réplicas con el mismo Redis comparten denylist y caché."""
    server = FakeServer()
    mock_login(cms)
    cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(json={})
    cms.get(f"{CMS}/StandardLoginAction_information.action").respond(json={})
    with TestClient(redis_app(server)) as a, TestClient(redis_app(server)) as b:
        r = a.post("/api/auth/login", json=LOGIN)
        a.headers["X-CSRF-Token"] = r.json()["csrfToken"]
        b.cookies.update(a.cookies)
        b.headers["X-CSRF-Token"] = r.json()["csrfToken"]
        assert a.get("/api/auth/me").status_code == 200
        calls = len(cms.calls)
        assert b.get("/api/auth/me").status_code == 200
        assert len(cms.calls) == calls  # caché compartida
        assert a.post("/api/auth/logout").status_code == 204
        assert b.get("/api/auth/me").json()["code"] == "unauthenticated"


def test_login_rate_limit_shared(cms):
    server = FakeServer()
    cms.post(f"{CMS}/StandardApiAction_login.action").respond(json={"result": 1})
    with TestClient(redis_app(server)) as a, TestClient(redis_app(server)) as b:
        codes = [c.post("/api/auth/login", json=LOGIN).status_code for c in (a, b) * 3]
    assert codes.count(429) == 1 and codes.count(401) == 5


def test_redis_down_fails_closed_on_login_and_session(cms, make_logged):
    server = FakeServer()
    c = make_logged(store=fake_redis(server))
    server.connected = False
    r = c.post("/api/auth/login", json=LOGIN)
    assert r.status_code == 503 and r.json()["code"] == "store_unavailable"
    r = c.get("/api/auth/me")  # denylist no verificable: nunca se asume sesión válida
    assert r.status_code == 503 and r.json()["code"] == "store_unavailable"
    r = c.post("/api/cms/StandardVehicleAction_list")  # CSRF también lee la sesión
    assert r.status_code == 503 and r.json()["code"] == "store_unavailable"
    r = c.post("/api/auth/logout")
    assert r.status_code == 503  # sin revocar no se confirma el cierre


def test_caches_degrade_without_store(cms, make_logged):
    """me y servidores: si falla el Store tras validar la sesión, se sirve sin caché."""
    c = make_logged()
    cms.get(f"{CMS}/StandardLoginAction_getNavPage.action").respond(json={})
    cms.get(f"{CMS}/StandardLoginAction_information.action").respond(json={})
    store = c.app.state.store
    real_get, real_set = store.get, store.set

    async def get(key):
        if key.startswith("rv:"):
            return await real_get(key)
        raise StoreUnavailable("x")

    async def set_(key, *a):
        raise StoreUnavailable("x")

    store.get, store.set = get, set_
    assert c.get("/api/auth/me").status_code == 200
    assert c.get("/api/auth/me").status_code == 200
    assert not any(k.startswith("me:") for k in store._data)


def test_redis_url_selects_redis_store():
    app = create_app(make_settings(redis_url="redis://localhost:6399/0"))
    assert isinstance(app.state.store, RedisStore)
    assert isinstance(create_app(make_settings()).state.store, MemoryStore)
