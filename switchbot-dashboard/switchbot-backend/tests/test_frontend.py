import pytest

from app import main


@pytest.fixture
def frontend_dist(tmp_path, monkeypatch):
    (tmp_path / "index.html").write_text('<div id="root"></div>')
    assets = tmp_path / "assets"
    assets.mkdir()
    (assets / "app.js").write_text('console.log("dashboard");')
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path)
    return tmp_path


def test_serve_spa_and_assets(client, frontend_dist):
    assert client.get("/").text == '<div id="root"></div>'
    fallback = client.get("/dashboard/meters")
    assert fallback.status_code == 200
    assert fallback.headers["content-type"].startswith("text/html")
    assert fallback.text == '<div id="root"></div>'
    asset = client.get("/assets/app.js")
    assert asset.status_code == 200
    assert asset.text == 'console.log("dashboard");'
    assert client.get("/assets/missing.js").status_code == 404


def test_spa_preserves_api_routes_and_other_methods(client, frontend_dist):
    assert client.get("/api/meters").json()["meters"] == []
    for path in ("/api", "/api/unknown", "/api/meters/missing/history"):
        response = client.get(path)
        assert response.status_code == 404
        assert "detail" in response.json()
    assert client.post("/dashboard/meters").status_code == 404


def test_missing_frontend_preserves_not_found(client, tmp_path, monkeypatch):
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path / "missing")
    assert client.get("/").status_code == 404
