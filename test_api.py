import pytest

import app as app_module


@pytest.fixture
def client():
    app_module.reset_store()
    app_module.app.config["TESTING"] = True
    with app_module.app.test_client() as c:
        yield c


def test_list_users(client):
    res = client.get("/api/users")
    assert res.status_code == 200
    assert res.get_json()["count"] == 3


def test_search_and_role_filter(client):
    assert client.get("/api/users?search=asha").get_json()["count"] == 1
    assert client.get("/api/users?role=designer").get_json()["count"] == 1


def test_get_user_and_404(client):
    assert client.get("/api/users/1").status_code == 200
    assert client.get("/api/users/999").status_code == 404


def test_create_user(client):
    res = client.post("/api/users", json={"name": "Ravi", "email": "ravi@example.com", "age": 21})
    assert res.status_code == 201
    assert res.get_json()["id"] == 4
    assert res.headers["Location"] == "/api/users/4"


def test_create_validation_errors(client):
    res = client.post("/api/users", json={"name": "", "email": "nope"})
    assert res.status_code == 400
    assert "name" in res.get_json()["details"]
    assert "email" in res.get_json()["details"]


def test_duplicate_email(client):
    res = client.post("/api/users", json={"name": "Copy", "email": "ASHA.RAO@example.com"})
    assert res.status_code == 409


def test_update_user(client):
    res = client.put("/api/users/2", json={"name": "Kiran P", "email": "kiran.patel@example.com", "role": "mentor"})
    assert res.status_code == 200
    assert res.get_json()["role"] == "mentor"


def test_update_missing_user(client):
    res = client.put("/api/users/99", json={"name": "X", "email": "x@example.com"})
    assert res.status_code == 404


def test_delete_user(client):
    assert client.delete("/api/users/1").status_code == 200
    assert client.get("/api/users/1").status_code == 404
    assert client.delete("/api/users/1").status_code == 404


def test_invalid_json_body(client):
    res = client.post("/api/users", data="not json", content_type="application/json")
    assert res.status_code == 400
