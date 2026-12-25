import os
import sys
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp(prefix="signova-test-"))
os.environ["DATABASE_URL"] = f"sqlite:///{(_tmp / 'test.db').as_posix()}"
os.environ["ENVIRONMENT"] = "test"
os.environ["SECRET_KEY"] = "test-secret-key-for-unit-tests-only-0123456789"
os.environ["LOCAL_STORAGE_DIR"] = str(_tmp / "media")
os.environ["SPEECH_PROVIDER"] = "none"
os.environ["MT_PROVIDER"] = "none"
os.environ["ALLOW_UNVERIFIED_SIGNS"] = "true"

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db.session import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.seed.run import seed  # noqa: E402


@pytest.fixture()
def db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as session:
        seed(session)
        yield session


@pytest.fixture()
def client(db):
    with TestClient(app) as test_client:
        yield test_client


def _make_user(db, email: str, role: str) -> User:
    user = User(email=email, hashed_password=hash_password("password123"), role=role)
    db.add(user)
    db.commit()
    return user


def _login(client, email: str) -> dict:
    token = client.post("/api/v1/auth/login", json={"email": email, "password": "password123"}).json()
    return {"Authorization": f"Bearer {token['access_token']}"}


@pytest.fixture()
def admin_headers(client, db):
    _make_user(db, "admin@example.com", "admin")
    return _login(client, "admin@example.com")


@pytest.fixture()
def reviewer_headers(client, db):
    _make_user(db, "reviewer@example.com", "reviewer")
    return _login(client, "reviewer@example.com")


@pytest.fixture()
def user_headers(client, db):
    _make_user(db, "user@example.com", "user")
    return _login(client, "user@example.com")
