API = "/api/v1"


def test_register_login_and_profile(client):
    res = client.post(f"{API}/auth/register",
                      json={"email": "New@Example.com", "password": "password123", "full_name": "New"})
    assert res.status_code == 201
    token = res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get(f"{API}/auth/me", headers=headers).json()["email"] == "new@example.com"
    assert client.post(f"{API}/auth/register",
                       json={"email": "new@example.com", "password": "password123"}).status_code == 409
    assert client.post(f"{API}/auth/login",
                       json={"email": "new@example.com", "password": "wrong-pass"}).status_code == 401
    res = client.patch(f"{API}/users/me", headers=headers, json={"playback_speed": 0.75})
    assert res.json()["playback_speed"] == 0.75


def test_languages_and_capabilities(client):
    langs = client.get(f"{API}/languages/sign").json()
    asl = next(lang for lang in langs if lang["code"] == "ase")
    assert asl["sign_counts"]["draft"] > 0
    caps = client.get(f"{API}/capabilities").json()
    assert caps["speech_recognition"]["available"] is False


def test_translate_saves_history_for_signed_in_user(client, user_headers):
    res = client.post(f"{API}/translate", headers=user_headers,
                      json={"text": "Thank you", "sign_language": "ase", "source_language": "en"})
    assert res.status_code == 200
    body = res.json()
    assert body["gloss"] == "THANK-YOU" and body["id"] is not None
    history = client.get(f"{API}/users/me/translations", headers=user_headers).json()
    assert history[0]["gloss"] == "THANK-YOU"


def test_translate_validation(client):
    assert client.post(f"{API}/translate", json={"text": "hi", "sign_language": "nope"}).status_code == 422
    assert client.post(f"{API}/translate", json={"text": "", "sign_language": "ase"}).status_code == 422


def test_speech_reports_unconfigured_provider(client):
    res = client.post(f"{API}/speech/transcribe", files={"file": ("a.webm", b"1234", "audio/webm")})
    assert res.status_code == 503
    assert "not configured" in res.json()["detail"]


def test_admin_requires_reviewer(client, user_headers):
    assert client.get(f"{API}/admin/stats", headers=user_headers).status_code == 403
    assert client.get(f"{API}/admin/stats").status_code == 401


def test_sign_review_workflow(client, reviewer_headers, admin_headers):
    animation = {"dominant": {"keyframes": [
        {"t": 0, "handshape": "B", "location": "chest", "palm": "back", "fingers": "up"}]}}
    res = client.post(f"{API}/admin/signs", headers=reviewer_headers, json={
        "sign_language": "ase", "gloss": "test-sign", "meaning": "test", "animation": animation,
        "source": "Unit test", "license": "CC0"})
    assert res.status_code == 201
    sign = res.json()
    assert sign["gloss"] == "TEST-SIGN" and sign["verification_status"] == "pending_review"

    # The author cannot approve their own sign; an admin can.
    res = client.post(f"{API}/admin/signs/{sign['id']}/review", headers=reviewer_headers,
                      json={"decision": "approved"})
    assert res.status_code == 403
    res = client.post(f"{API}/admin/signs/{sign['id']}/review", headers=admin_headers,
                      json={"decision": "approved", "notes": "Looks right"})
    assert res.json()["verification_status"] == "verified"

    # Editing a verified sign sends it back to review.
    res = client.put(f"{API}/admin/signs/{sign['id']}", headers=admin_headers, json={"meaning": "testing"})
    assert res.json()["verification_status"] == "pending_review"
    reviews = client.get(f"{API}/admin/signs/{sign['id']}/reviews", headers=admin_headers).json()
    assert reviews[0]["decision"] == "approved"


def test_invalid_animation_rejected(client, reviewer_headers):
    res = client.post(f"{API}/admin/signs", headers=reviewer_headers, json={
        "sign_language": "ase", "gloss": "bad", "meaning": "bad", "source": "x", "license": "y",
        "animation": {"dominant": {"keyframes": []}}})
    assert res.status_code == 422


def test_translation_memory_entry(client, admin_headers):
    res = client.post(f"{API}/admin/translation-memory", headers=admin_headers, json={
        "text": "Nice to meet you", "sign_language": "ase", "glosses": ["GOOD", "YOU"]})
    assert res.status_code == 201
    result = client.post(f"{API}/translate", json={"text": "nice to meet you!", "sign_language": "ase",
                                                   "source_language": "en"}).json()
    assert result["used_translation_memory"] is True
    assert result["status"] == "partial"  # memory uses draft signs
    assert [s["gloss"] for s in result["segments"]] == ["GOOD", "YOU"]


def test_json_import_enters_review_queue(client, reviewer_headers):
    payload = b'[{"gloss": "IMPORTED", "meaning": "imported"}, {"gloss": "HELLO", "meaning": "hello"}, {"meaning": "x"}]'
    res = client.post(f"{API}/admin/import/json", headers=reviewer_headers,
                      data={"sign_language": "ase", "source": "Dataset X", "license": "CC-BY-4.0"},
                      files={"file": ("signs.json", payload, "application/json")})
    body = res.json()
    assert body["created"] == ["IMPORTED"] and body["skipped"] == ["HELLO"] and len(body["errors"]) == 1
