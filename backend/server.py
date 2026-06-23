"""StudentOS AI - FastAPI backend."""
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

import os
import io
import uuid
import logging
import asyncio
from datetime import datetime, timezone, timedelta
from typing import Optional, Any

import bcrypt
import jwt
from bson import ObjectId
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, Response, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from pypdf import PdfReader

import ai_service
from seed_opportunities import OPPORTUNITIES

# ------------------- Setup -------------------
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("studentos")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALGO = "HS256"
ACCESS_TTL = timedelta(days=7)

app = FastAPI(title="StudentOS AI")
api = APIRouter(prefix="/api")

origins_raw = os.environ.get("CORS_ORIGINS", "")
allowed_origins = [o.strip() for o in origins_raw.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ------------------- Helpers -------------------
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_token(user_id: str, email: str) -> str:
    payload = {
        "sub": user_id,
        "email": email,
        "exp": datetime.now(timezone.utc) + ACCESS_TTL,
        "type": "access",
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)


async def get_current_user(request: Request) -> dict:
    token = request.cookies.get("access_token")
    if not token:
        auth = request.headers.get("Authorization", "")
        if auth.startswith("Bearer "):
            token = auth[7:]
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGO])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await db.users.find_one({"_id": ObjectId(payload["sub"])})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    user["id"] = str(user["_id"])
    user.pop("_id", None)
    user.pop("password_hash", None)
    return user


def set_auth_cookie(response: Response, token: str):
    response.set_cookie(
        key="access_token",
        value=token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=int(ACCESS_TTL.total_seconds()),
        path="/",
    )


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


# ------------------- Models -------------------
class RegisterIn(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    email: EmailStr
    password: str = Field(min_length=6, max_length=200)


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class ResumeTextIn(BaseModel):
    text: str = Field(min_length=20)


class JDAnalyzeIn(BaseModel):
    jd_text: str = Field(min_length=20)


class ChatIn(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class ApplicationCreateIn(BaseModel):
    opportunity_id: str
    stage: str = "saved"
    notes: Optional[str] = None


class ApplicationUpdateIn(BaseModel):
    stage: Optional[str] = None
    notes: Optional[str] = None


VALID_STAGES = ["saved", "applied", "assessment", "interview", "shortlisted", "offer"]


# ------------------- Auth Routes -------------------
@api.post("/auth/register")
async def register(payload: RegisterIn, response: Response):
    email = payload.email.lower().strip()
    existing = await db.users.find_one({"email": email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    doc = {
        "name": payload.name.strip(),
        "email": email,
        "password_hash": hash_password(payload.password),
        "created_at": now_iso(),
        "profile": None,
    }
    res = await db.users.insert_one(doc)
    user_id = str(res.inserted_id)
    token = create_token(user_id, email)
    set_auth_cookie(response, token)
    return {
        "id": user_id,
        "name": doc["name"],
        "email": email,
        "token": token,
        "has_profile": False,
    }


@api.post("/auth/login")
async def login(payload: LoginIn, response: Response):
    email = payload.email.lower().strip()
    user = await db.users.find_one({"email": email})
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user_id = str(user["_id"])
    token = create_token(user_id, email)
    set_auth_cookie(response, token)
    return {
        "id": user_id,
        "name": user.get("name", ""),
        "email": email,
        "token": token,
        "has_profile": bool(user.get("profile")),
    }


@api.post("/auth/logout")
async def logout(response: Response):
    response.delete_cookie("access_token", path="/")
    return {"ok": True}


@api.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return {
        "id": user["id"],
        "name": user.get("name", ""),
        "email": user.get("email", ""),
        "has_profile": bool(user.get("profile")),
        "profile": user.get("profile"),
    }


# ------------------- Profile -------------------
def _extract_pdf_text(content: bytes) -> str:
    reader = PdfReader(io.BytesIO(content))
    parts = []
    for page in reader.pages:
        try:
            parts.append(page.extract_text() or "")
        except Exception:
            continue
    return "\n".join(parts).strip()


@api.post("/profile/upload-resume")
async def upload_resume(file: UploadFile = File(...), user=Depends(get_current_user)):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Empty file")
    fname = (file.filename or "").lower()
    if fname.endswith(".pdf"):
        text = _extract_pdf_text(content)
    else:
        try:
            text = content.decode("utf-8", errors="ignore")
        except Exception:
            raise HTTPException(status_code=400, detail="Unsupported file format")
    if len(text.strip()) < 30:
        raise HTTPException(status_code=400, detail="Could not extract enough text from resume")
    profile = await ai_service.parse_resume(text)
    profile["raw_text_preview"] = text[:1000]
    profile["user_id"] = user["id"]
    profile["updated_at"] = now_iso()
    await db.users.update_one(
        {"_id": ObjectId(user["id"])}, {"$set": {"profile": profile}}
    )
    # Invalidate cached match scores
    await db.match_cache.delete_many({"user_id": user["id"]})
    return profile


@api.post("/profile/from-text")
async def profile_from_text(payload: ResumeTextIn, user=Depends(get_current_user)):
    profile = await ai_service.parse_resume(payload.text)
    profile["raw_text_preview"] = payload.text[:1000]
    profile["user_id"] = user["id"]
    profile["updated_at"] = now_iso()
    await db.users.update_one(
        {"_id": ObjectId(user["id"])}, {"$set": {"profile": profile}}
    )
    await db.match_cache.delete_many({"user_id": user["id"]})
    return profile


@api.get("/profile")
async def get_profile(user=Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    return full.get("profile") if full else None


# ------------------- Opportunities -------------------
def _serialize_opp(doc: dict) -> dict:
    out = dict(doc)
    out["id"] = str(out.pop("_id"))
    return out


async def _get_or_compute_match(user_id: str, profile: dict, opp: dict) -> dict:
    key = {"user_id": user_id, "opportunity_id": opp["id"]}
    cached = await db.match_cache.find_one(key)
    if cached:
        return cached["match"]
    if not profile:
        return {
            "overall_score": 0,
            "skill_breakdown": [],
            "strong_areas": [],
            "improvement_areas": [],
            "recommendation": "skip",
            "reason": "Upload your resume to see match score",
        }
    match = await ai_service.match_score(profile, opp)
    await db.match_cache.insert_one({**key, "match": match, "created_at": now_iso()})
    return match


def _eligibility(profile: dict, opp: dict) -> dict:
    if not profile:
        return {"status": "unknown", "reasons": ["Upload your resume first"]}
    reasons_ok = []
    reasons_partial = []
    reasons_fail = []

    # Grad year
    grad = profile.get("graduation_year")
    req_years = opp.get("graduation_years") or []
    if req_years:
        if grad is None:
            reasons_partial.append("Graduation year not detected in resume")
        elif grad in req_years:
            reasons_ok.append(f"Graduation year {grad} matches requirement")
        else:
            reasons_fail.append(f"Required batch: {req_years}, your batch: {grad}")

    # CGPA
    min_cgpa = opp.get("min_cgpa") or 0
    cgpa = profile.get("cgpa")
    if min_cgpa > 0:
        if cgpa is None:
            reasons_partial.append("CGPA not detected in resume")
        elif cgpa >= min_cgpa:
            reasons_ok.append(f"CGPA {cgpa} meets minimum {min_cgpa}")
        else:
            reasons_fail.append(f"CGPA {cgpa} below minimum {min_cgpa}")

    # Skills
    have = {s.lower() for s in (profile.get("skills") or []) if isinstance(s, str)}
    req = [s for s in (opp.get("skills_required") or []) if isinstance(s, str)]
    matched = [s for s in req if s.lower() in have]
    missing = [s for s in req if s.lower() not in have]
    if req:
        if not missing:
            reasons_ok.append("All required skills present")
        elif len(matched) >= len(req) / 2:
            reasons_partial.append(f"Missing skills: {', '.join(missing)}")
        else:
            reasons_fail.append(f"Missing key skills: {', '.join(missing)}")

    # Deadline
    deadline = opp.get("deadline")
    if deadline:
        try:
            dt = datetime.fromisoformat(deadline.replace("Z", "+00:00"))
            if dt < datetime.now(timezone.utc):
                reasons_fail.append("Application deadline has passed")
            else:
                reasons_ok.append("Application is currently open")
        except Exception:
            pass

    if reasons_fail:
        status = "not_eligible"
    elif reasons_partial:
        status = "partial"
    else:
        status = "eligible"
    return {
        "status": status,
        "reasons_ok": reasons_ok,
        "reasons_partial": reasons_partial,
        "reasons_fail": reasons_fail,
        "missing_skills": missing,
    }


@api.get("/opportunities")
async def list_opportunities(
    type: Optional[str] = None,
    q: Optional[str] = None,
    user=Depends(get_current_user),
):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    profile = full.get("profile") if full else None

    query: dict = {}
    if type and type != "all":
        query["type"] = type
    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"company": {"$regex": q, "$options": "i"}},
        ]
    cursor = db.opportunities.find(query)
    docs = await cursor.to_list(length=200)
    items = []
    for d in docs:
        opp = _serialize_opp(d)
        elig = _eligibility(profile, opp)
        items.append({**opp, "eligibility": elig})
    # Sort by deadline ascending
    items.sort(key=lambda x: x.get("deadline") or "9999")
    return items


@api.get("/opportunities/top")
async def top_opportunities(user=Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    profile = full.get("profile") if full else None
    docs = await db.opportunities.find({}).to_list(length=200)
    if not profile:
        return []
    # Score subset for speed: pre-filter by skill overlap
    have = {s.lower() for s in (profile.get("skills") or []) if isinstance(s, str)}
    scored = []
    for d in docs:
        opp = _serialize_opp(d)
        req = [s.lower() for s in (opp.get("skills_required") or [])]
        overlap = len([s for s in req if s in have]) if req else 0
        scored.append((overlap, opp))
    scored.sort(key=lambda x: x[0], reverse=True)
    candidates = [opp for _, opp in scored[:8]]
    # Compute AI match for top candidates in parallel
    results = await asyncio.gather(
        *[_get_or_compute_match(user["id"], profile, opp) for opp in candidates]
    )
    enriched = []
    for opp, match in zip(candidates, results):
        elig = _eligibility(profile, opp)
        enriched.append({**opp, "match": match, "eligibility": elig})
    enriched.sort(key=lambda x: x["match"].get("overall_score", 0), reverse=True)
    return enriched[:5]


@api.get("/opportunities/{opp_id}")
async def get_opportunity(opp_id: str, user=Depends(get_current_user)):
    try:
        d = await db.opportunities.find_one({"_id": ObjectId(opp_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    if not d:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    opp = _serialize_opp(d)
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    profile = full.get("profile") if full else None
    elig = _eligibility(profile, opp)
    match = await _get_or_compute_match(user["id"], profile, opp) if profile else None
    return {**opp, "eligibility": elig, "match": match}


# ------------------- JD Analyzer -------------------
@api.post("/jd/analyze")
async def jd_analyze(payload: JDAnalyzeIn, user=Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    profile = (full.get("profile") if full else None) or {}
    if not profile:
        raise HTTPException(status_code=400, detail="Upload your resume first")
    result = await ai_service.analyze_jd(profile, payload.jd_text)
    return result


# ------------------- Interview Prep -------------------
@api.post("/interview/{opp_id}")
async def interview_prep(opp_id: str, user=Depends(get_current_user)):
    try:
        d = await db.opportunities.find_one({"_id": ObjectId(opp_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    if not d:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    profile = (full.get("profile") if full else None) or {}
    opp = _serialize_opp(d)
    questions = await ai_service.generate_interview_questions(profile, opp)
    return {"opportunity": {"id": opp["id"], "title": opp["title"], "company": opp["company"]}, "questions": questions}


# ------------------- Applications (Kanban) -------------------
def _serialize_app(doc: dict) -> dict:
    out = dict(doc)
    out["id"] = str(out.pop("_id"))
    return out


@api.get("/applications")
async def list_applications(user=Depends(get_current_user)):
    docs = await db.applications.find({"user_id": user["id"]}).to_list(length=500)
    return [_serialize_app(d) for d in docs]


@api.post("/applications")
async def create_application(payload: ApplicationCreateIn, user=Depends(get_current_user)):
    if payload.stage not in VALID_STAGES:
        raise HTTPException(status_code=400, detail="Invalid stage")
    try:
        opp = await db.opportunities.find_one({"_id": ObjectId(payload.opportunity_id)})
    except Exception:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    if not opp:
        raise HTTPException(status_code=404, detail="Opportunity not found")
    # Upsert (one app per user-opp)
    existing = await db.applications.find_one(
        {"user_id": user["id"], "opportunity_id": payload.opportunity_id}
    )
    if existing:
        await db.applications.update_one(
            {"_id": existing["_id"]},
            {"$set": {"stage": payload.stage, "notes": payload.notes, "updated_at": now_iso()}},
        )
        doc = await db.applications.find_one({"_id": existing["_id"]})
        return _serialize_app(doc)
    doc = {
        "user_id": user["id"],
        "opportunity_id": payload.opportunity_id,
        "title": opp.get("title"),
        "company": opp.get("company"),
        "type": opp.get("type"),
        "logo_seed": opp.get("logo_seed"),
        "stage": payload.stage,
        "notes": payload.notes,
        "created_at": now_iso(),
        "updated_at": now_iso(),
    }
    res = await db.applications.insert_one(doc)
    doc["_id"] = res.inserted_id
    return _serialize_app(doc)


@api.patch("/applications/{app_id}")
async def update_application(app_id: str, payload: ApplicationUpdateIn, user=Depends(get_current_user)):
    if payload.stage and payload.stage not in VALID_STAGES:
        raise HTTPException(status_code=400, detail="Invalid stage")
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not update:
        raise HTTPException(status_code=400, detail="No updates provided")
    update["updated_at"] = now_iso()
    try:
        result = await db.applications.update_one(
            {"_id": ObjectId(app_id), "user_id": user["id"]}, {"$set": update}
        )
    except Exception:
        raise HTTPException(status_code=404, detail="Application not found")
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    doc = await db.applications.find_one({"_id": ObjectId(app_id)})
    return _serialize_app(doc)


@api.delete("/applications/{app_id}")
async def delete_application(app_id: str, user=Depends(get_current_user)):
    try:
        result = await db.applications.delete_one(
            {"_id": ObjectId(app_id), "user_id": user["id"]}
        )
    except Exception:
        raise HTTPException(status_code=404, detail="Application not found")
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Application not found")
    return {"ok": True}


# ------------------- Dashboard -------------------
@api.get("/dashboard")
async def dashboard(user=Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    profile = full.get("profile") if full else None
    apps = await db.applications.find({"user_id": user["id"]}).to_list(length=500)
    stage_counts = {s: 0 for s in VALID_STAGES}
    for a in apps:
        stage_counts[a.get("stage", "saved")] = stage_counts.get(a.get("stage", "saved"), 0) + 1
    total_opps = await db.opportunities.count_documents({})

    # Profile completion
    completion = 0
    if profile:
        scored = 0
        if profile.get("skills"):
            scored += 1
        if profile.get("university") or profile.get("degree"):
            scored += 1
        if profile.get("graduation_year"):
            scored += 1
        if profile.get("projects"):
            scored += 1
        if profile.get("experience"):
            scored += 1
        if profile.get("target_roles"):
            scored += 1
        completion = int((scored / 6) * 100)

    top = []
    priorities = {"priorities": []}
    if profile:
        try:
            top = await top_opportunities(user)
            priorities = await ai_service.today_priorities(profile, [_serialize_app(a) for a in apps], top)
        except Exception as e:
            logger.exception("priorities failed: %s", e)

    skills = profile.get("skills") if profile else []
    skill_gap = []
    if profile and top:
        have = {s.lower() for s in skills}
        gap = {}
        for o in top:
            for s in o.get("skills_required", []):
                if s.lower() not in have:
                    gap[s] = gap.get(s, 0) + 1
        skill_gap = [s for s, _ in sorted(gap.items(), key=lambda x: -x[1])][:6]

    return {
        "profile_completion": completion,
        "applications_count": len(apps),
        "interviews_count": stage_counts.get("interview", 0),
        "offers_count": stage_counts.get("offer", 0),
        "active_opportunities": total_opps,
        "stage_counts": stage_counts,
        "top_opportunities": top,
        "priorities": priorities.get("priorities", []),
        "skill_gap": skill_gap,
        "has_profile": bool(profile),
    }


# ------------------- Copilot Chat -------------------
@api.post("/copilot/chat")
async def copilot_chat(payload: ChatIn, user=Depends(get_current_user)):
    full = await db.users.find_one({"_id": ObjectId(user["id"])})
    profile = (full.get("profile") if full else None) or {"user_id": user["id"]}
    profile["user_id"] = user["id"]
    # Load last history
    history_docs = (
        await db.chat_messages.find({"user_id": user["id"]})
        .sort("created_at", 1)
        .to_list(length=40)
    )
    history = [{"role": d["role"], "content": d["content"]} for d in history_docs]
    # Save user message
    await db.chat_messages.insert_one(
        {"user_id": user["id"], "role": "user", "content": payload.message, "created_at": now_iso()}
    )
    reply = await ai_service.career_chat(profile, history, payload.message)
    await db.chat_messages.insert_one(
        {"user_id": user["id"], "role": "assistant", "content": reply, "created_at": now_iso()}
    )
    return {"reply": reply}


@api.get("/copilot/history")
async def copilot_history(user=Depends(get_current_user)):
    docs = (
        await db.chat_messages.find({"user_id": user["id"]})
        .sort("created_at", 1)
        .to_list(length=200)
    )
    return [
        {"id": str(d["_id"]), "role": d["role"], "content": d["content"], "created_at": d["created_at"]}
        for d in docs
    ]


@api.delete("/copilot/history")
async def clear_history(user=Depends(get_current_user)):
    await db.chat_messages.delete_many({"user_id": user["id"]})
    return {"ok": True}


# ------------------- Health -------------------
@api.get("/")
async def root():
    return {"name": "StudentOS AI", "status": "ok"}


app.include_router(api)


# ------------------- Startup -------------------
@app.on_event("startup")
async def startup_event():
    await db.users.create_index("email", unique=True)
    await db.applications.create_index([("user_id", 1)])
    await db.applications.create_index([("user_id", 1), ("opportunity_id", 1)], unique=True)
    await db.match_cache.create_index([("user_id", 1), ("opportunity_id", 1)], unique=True)
    await db.chat_messages.create_index([("user_id", 1), ("created_at", 1)])

    # Seed opportunities (idempotent by title+company)
    for opp in OPPORTUNITIES:
        existing = await db.opportunities.find_one(
            {"title": opp["title"], "company": opp["company"]}
        )
        if not existing:
            await db.opportunities.insert_one(dict(opp))
    logger.info("Opportunities seeded.")

    # Seed admin
    admin_email = os.environ.get("ADMIN_EMAIL")
    admin_password = os.environ.get("ADMIN_PASSWORD")
    if admin_email and admin_password:
        existing = await db.users.find_one({"email": admin_email})
        if not existing:
            await db.users.insert_one(
                {
                    "name": "Admin",
                    "email": admin_email,
                    "password_hash": hash_password(admin_password),
                    "role": "admin",
                    "created_at": now_iso(),
                    "profile": None,
                }
            )
            logger.info("Admin seeded.")


@app.on_event("shutdown")
async def shutdown_event():
    client.close()
