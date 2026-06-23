"""StudentOS AI backend regression tests.

Covers: auth, profile, opportunities, JD analyzer, interview, applications,
copilot, dashboard. Uses public REACT_APP_BACKEND_URL.
"""
import os
import time
import uuid
import pytest
import requests
from dotenv import load_dotenv

# Load env vars from frontend/.env to read the public URL
load_dotenv("/app/frontend/.env")

BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@studentos.ai"
ADMIN_PASSWORD = "Admin@StudentOS2026"

SAMPLE_RESUME = """
John Doe
Email: john@example.com
B.Tech Computer Science, IIT Bombay
Graduation Year: 2026
CGPA: 8.7

Skills: Python, JavaScript, React, FastAPI, MongoDB, SQL, Docker, AWS, Machine Learning, TensorFlow, PyTorch, Git, Linux

Projects:
- Built an AI-powered career recommendation system using Python, FastAPI and Gemini.
- Created a real-time chat app with React, Node and Socket.io.

Experience:
- SDE Intern at Acme Corp (2024) - built REST APIs in Python, deployed on AWS.

Target roles: SDE, ML Engineer, Backend Engineer
"""

SAMPLE_JD = """
We are hiring a Software Engineering Intern at a fintech startup.
Required skills: Python, FastAPI, MongoDB, REST APIs, Git, Docker, AWS.
Nice to have: TypeScript, React, Kafka, Kubernetes.
Responsibilities: build microservices, write tests, deploy on AWS.
"""


# --------- Fixtures ---------
@pytest.fixture(scope="session")
def admin_token():
    r = requests.post(
        f"{API}/auth/login",
        json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD},
        timeout=30,
    )
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data and data["token"]
    return data["token"]


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}"}


@pytest.fixture(scope="session")
def fresh_user():
    """Register a fresh user; returns (token, email)."""
    email = f"test.user.{uuid.uuid4().hex[:8]}@studentos.ai"
    password = "FreshUser@2026!"
    r = requests.post(
        f"{API}/auth/register",
        json={"name": "Fresh Tester", "email": email, "password": password},
        timeout=30,
    )
    assert r.status_code == 200, f"Register failed: {r.status_code} {r.text}"
    data = r.json()
    assert "token" in data
    return data["token"], email


@pytest.fixture(scope="session")
def fresh_headers(fresh_user):
    return {"Authorization": f"Bearer {fresh_user[0]}"}


# --------- Health ---------
def test_root():
    r = requests.get(f"{API}/", timeout=15)
    assert r.status_code == 200
    assert r.json().get("status") == "ok"


# --------- Auth ---------
def test_admin_login(admin_token):
    assert admin_token

def test_register_duplicate_email(fresh_user):
    _, email = fresh_user
    r = requests.post(
        f"{API}/auth/register",
        json={"name": "Dup", "email": email, "password": "Whatever123"},
        timeout=15,
    )
    assert r.status_code == 400

def test_login_invalid():
    r = requests.post(
        f"{API}/auth/login",
        json={"email": ADMIN_EMAIL, "password": "wrongpass"},
        timeout=15,
    )
    assert r.status_code == 401

def test_me(admin_headers):
    r = requests.get(f"{API}/auth/me", headers=admin_headers, timeout=15)
    assert r.status_code == 200
    data = r.json()
    assert data["email"] == ADMIN_EMAIL
    assert "has_profile" in data

def test_me_unauth():
    r = requests.get(f"{API}/auth/me", timeout=15)
    assert r.status_code == 401


# --------- Opportunities (list with no profile required) ---------
def test_list_opportunities(admin_headers):
    r = requests.get(f"{API}/opportunities", headers=admin_headers, timeout=15)
    assert r.status_code == 200
    items = r.json()
    assert isinstance(items, list)
    assert len(items) >= 20, f"Expected ~29 seeded opps, got {len(items)}"
    sample = items[0]
    for key in ("id", "title", "company", "type", "eligibility"):
        assert key in sample

def test_opportunities_filter_internship(admin_headers):
    r = requests.get(
        f"{API}/opportunities?type=internship", headers=admin_headers, timeout=15
    )
    assert r.status_code == 200
    items = r.json()
    assert len(items) > 0
    assert all(o["type"] == "internship" for o in items)

def test_opportunities_search(admin_headers):
    r = requests.get(
        f"{API}/opportunities?q=Google", headers=admin_headers, timeout=15
    )
    assert r.status_code == 200
    items = r.json()
    # Should match at least one Google opp if seeded
    if items:
        assert any("google" in (o.get("company", "") + o.get("title", "")).lower() for o in items)


# --------- Profile from text (Gemini) ---------
def test_profile_from_text(fresh_headers):
    r = requests.post(
        f"{API}/profile/from-text",
        headers=fresh_headers,
        json={"text": SAMPLE_RESUME},
        timeout=90,
    )
    assert r.status_code == 200, f"profile/from-text failed: {r.text}"
    profile = r.json()
    assert isinstance(profile.get("skills"), list)
    assert len(profile["skills"]) > 0, "Skills list should be populated"
    # AI may parse different forms; accept either
    assert profile.get("graduation_year") in (2026, None) or isinstance(
        profile.get("graduation_year"), int
    )
    # Check field structure
    for k in ("skills", "raw_text_preview"):
        assert k in profile

def test_get_profile_after_set(fresh_headers):
    r = requests.get(f"{API}/profile", headers=fresh_headers, timeout=15)
    assert r.status_code == 200
    profile = r.json()
    assert profile is not None
    assert isinstance(profile.get("skills"), list)


# --------- Top Opportunities (after profile set) ---------
def test_top_opportunities(fresh_headers):
    r = requests.get(
        f"{API}/opportunities/top", headers=fresh_headers, timeout=180
    )
    assert r.status_code == 200, r.text
    items = r.json()
    assert isinstance(items, list)
    if items:
        first = items[0]
        assert "match" in first
        assert "eligibility" in first
        assert "overall_score" in first["match"]
        assert first["match"]["recommendation"] in ("apply", "improve", "skip")


# --------- Single Opportunity ---------
@pytest.fixture(scope="session")
def some_opportunity_id(admin_headers):
    r = requests.get(f"{API}/opportunities", headers=admin_headers, timeout=15)
    assert r.status_code == 200
    items = r.json()
    return items[0]["id"]

def test_get_single_opportunity(fresh_headers, some_opportunity_id):
    r = requests.get(
        f"{API}/opportunities/{some_opportunity_id}",
        headers=fresh_headers,
        timeout=60,
    )
    assert r.status_code == 200
    data = r.json()
    assert "eligibility" in data
    assert "match" in data
    assert "overall_score" in data["match"]

def test_get_opportunity_not_found(admin_headers):
    r = requests.get(
        f"{API}/opportunities/000000000000000000000000",
        headers=admin_headers,
        timeout=15,
    )
    assert r.status_code == 404


# --------- JD Analyzer ---------
def test_jd_analyze(fresh_headers):
    r = requests.post(
        f"{API}/jd/analyze",
        headers=fresh_headers,
        json={"jd_text": SAMPLE_JD},
        timeout=90,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    # Check expected keys (best effort, AI structured)
    assert any(k in data for k in ("resume_match_score", "match_score"))
    assert any(k in data for k in ("missing_skills", "missing", "skills_missing"))


# --------- Interview Prep ---------
def test_interview_prep(fresh_headers, some_opportunity_id):
    r = requests.post(
        f"{API}/interview/{some_opportunity_id}",
        headers=fresh_headers,
        timeout=120,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert "questions" in data


# --------- Applications CRUD ---------
def test_application_crud(fresh_headers, some_opportunity_id):
    # Create
    r = requests.post(
        f"{API}/applications",
        headers=fresh_headers,
        json={"opportunity_id": some_opportunity_id, "stage": "saved"},
        timeout=15,
    )
    assert r.status_code == 200, r.text
    app = r.json()
    assert app["stage"] == "saved"
    assert app["opportunity_id"] == some_opportunity_id
    app_id = app["id"]

    # List
    r = requests.get(f"{API}/applications", headers=fresh_headers, timeout=15)
    assert r.status_code == 200
    items = r.json()
    assert any(a["id"] == app_id for a in items)

    # Update stage
    r = requests.patch(
        f"{API}/applications/{app_id}",
        headers=fresh_headers,
        json={"stage": "applied"},
        timeout=15,
    )
    assert r.status_code == 200
    assert r.json()["stage"] == "applied"

    # Invalid stage
    r = requests.patch(
        f"{API}/applications/{app_id}",
        headers=fresh_headers,
        json={"stage": "bogus"},
        timeout=15,
    )
    assert r.status_code == 400

    # Delete
    r = requests.delete(f"{API}/applications/{app_id}", headers=fresh_headers, timeout=15)
    assert r.status_code == 200

    # Verify gone
    r = requests.get(f"{API}/applications", headers=fresh_headers, timeout=15)
    assert all(a["id"] != app_id for a in r.json())


# --------- Copilot ---------
def test_copilot_chat(fresh_headers):
    r = requests.post(
        f"{API}/copilot/chat",
        headers=fresh_headers,
        json={"message": "What should I focus on this week to land a backend internship?"},
        timeout=90,
    )
    assert r.status_code == 200, r.text
    data = r.json()
    assert isinstance(data.get("reply"), str)
    assert len(data["reply"]) > 0

def test_copilot_history(fresh_headers):
    r = requests.get(f"{API}/copilot/history", headers=fresh_headers, timeout=15)
    assert r.status_code == 200
    items = r.json()
    assert isinstance(items, list)
    assert len(items) >= 2  # user + assistant

def test_copilot_history_clear(fresh_headers):
    r = requests.delete(f"{API}/copilot/history", headers=fresh_headers, timeout=15)
    assert r.status_code == 200
    r = requests.get(f"{API}/copilot/history", headers=fresh_headers, timeout=15)
    assert r.json() == []


# --------- Dashboard ---------
def test_dashboard(fresh_headers):
    r = requests.get(f"{API}/dashboard", headers=fresh_headers, timeout=180)
    assert r.status_code == 200, r.text
    data = r.json()
    for key in (
        "profile_completion",
        "applications_count",
        "top_opportunities",
        "priorities",
        "skill_gap",
        "has_profile",
    ):
        assert key in data
    assert data["has_profile"] is True
