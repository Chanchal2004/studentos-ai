"""AI service wrapper around Gemini 3 Flash via emergentintegrations."""
import os
import json
import re
import uuid
from typing import Any
from emergentintegrations.llm.chat import LlmChat, UserMessage

EMERGENT_LLM_KEY = os.environ.get("EMERGENT_LLM_KEY")
MODEL_PROVIDER = "gemini"
MODEL_NAME = "gemini-3-flash-preview"


def _new_chat(system_message: str, session_id: str | None = None) -> LlmChat:
    return LlmChat(
        api_key=EMERGENT_LLM_KEY,
        session_id=session_id or str(uuid.uuid4()),
        system_message=system_message,
    ).with_model(MODEL_PROVIDER, MODEL_NAME)


def _extract_json(text: str) -> Any:
    """Extract first JSON object/array from a model response."""
    if not text:
        return None
    # Try direct first
    try:
        return json.loads(text)
    except Exception:
        pass
    # Strip code fences
    cleaned = re.sub(r"```(?:json)?", "", text).replace("```", "").strip()
    try:
        return json.loads(cleaned)
    except Exception:
        pass
    # Greedy match
    m = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", cleaned)
    if m:
        try:
            return json.loads(m.group(1))
        except Exception:
            return None
    return None


async def parse_resume(resume_text: str) -> dict:
    system = (
        "You are an expert resume parser. Extract structured career data from raw resume text. "
        "Return ONLY valid JSON, no prose, no markdown fences. "
        "Schema: { name: string, email: string, phone: string, headline: string, location: string, "
        "graduation_year: number | null, cgpa: number | null, university: string, degree: string, "
        "skills: string[] (deduplicated, normalized canonical names like 'Python','SQL','React'), "
        "projects: [{ name, description, tech: string[] }], "
        "experience: [{ role, company, duration, description }], "
        "certifications: string[], interests: string[], target_roles: string[] (3-5 inferred role titles) }"
    )
    chat = _new_chat(system)
    text = resume_text[:12000]
    msg = UserMessage(
        text=f"Parse this resume. Return JSON only.\n\n---RESUME---\n{text}\n---END---"
    )
    raw = await chat.send_message(msg)
    data = _extract_json(raw) or {}
    # Defensive defaults
    defaults = {
        "name": "",
        "email": "",
        "phone": "",
        "headline": "",
        "location": "",
        "graduation_year": None,
        "cgpa": None,
        "university": "",
        "degree": "",
        "skills": [],
        "projects": [],
        "experience": [],
        "certifications": [],
        "interests": [],
        "target_roles": [],
    }
    for k, v in defaults.items():
        data.setdefault(k, v)
    # Normalize skills to title-case-ish unique
    if isinstance(data.get("skills"), list):
        seen = set()
        norm = []
        for s in data["skills"]:
            if not isinstance(s, str):
                continue
            key = s.strip().lower()
            if key and key not in seen:
                seen.add(key)
                norm.append(s.strip())
        data["skills"] = norm
    return data


async def match_score(profile: dict, opportunity: dict) -> dict:
    system = (
        "You are an AI career matcher. Given a student profile and an opportunity, "
        "compute a match. Return ONLY JSON. Schema: "
        "{ overall_score: number (0-100), "
        "  skill_breakdown: [{ skill: string, score: number (0-100), have: boolean }], "
        "  strong_areas: string[], improvement_areas: string[], "
        "  recommendation: 'apply' | 'improve' | 'skip', "
        "  reason: string (1-2 sentences, concrete) }"
    )
    chat = _new_chat(system)
    payload = {
        "profile": {
            "skills": profile.get("skills", []),
            "graduation_year": profile.get("graduation_year"),
            "cgpa": profile.get("cgpa"),
            "projects": profile.get("projects", []),
            "experience": profile.get("experience", []),
            "target_roles": profile.get("target_roles", []),
        },
        "opportunity": {
            "title": opportunity.get("title"),
            "company": opportunity.get("company"),
            "type": opportunity.get("type"),
            "skills_required": opportunity.get("skills_required", []),
            "skills_preferred": opportunity.get("skills_preferred", []),
            "graduation_years": opportunity.get("graduation_years", []),
            "min_cgpa": opportunity.get("min_cgpa"),
            "description": opportunity.get("description"),
        },
    }
    msg = UserMessage(text=f"Compute match. Return JSON only.\n\n{json.dumps(payload)}")
    raw = await chat.send_message(msg)
    data = _extract_json(raw) or {}
    data.setdefault("overall_score", 0)
    data.setdefault("skill_breakdown", [])
    data.setdefault("strong_areas", [])
    data.setdefault("improvement_areas", [])
    data.setdefault("recommendation", "skip")
    data.setdefault("reason", "")
    return data


async def analyze_jd(profile: dict, jd_text: str) -> dict:
    system = (
        "You are an ATS and resume-vs-JD analysis engine. Compare profile to JD. "
        "Return ONLY JSON. Schema: "
        "{ resume_match_score: number (0-100), "
        "  missing_skills: string[], missing_keywords: string[], "
        "  ats_suggestions: string[], resume_improvements: string[], "
        "  strong_points: string[] }"
    )
    chat = _new_chat(system)
    payload = {
        "profile": {
            "skills": profile.get("skills", []),
            "projects": profile.get("projects", []),
            "experience": profile.get("experience", []),
        },
        "job_description": jd_text[:8000],
    }
    msg = UserMessage(text=f"Analyze. Return JSON only.\n\n{json.dumps(payload)}")
    raw = await chat.send_message(msg)
    data = _extract_json(raw) or {}
    data.setdefault("resume_match_score", 0)
    data.setdefault("missing_skills", [])
    data.setdefault("missing_keywords", [])
    data.setdefault("ats_suggestions", [])
    data.setdefault("resume_improvements", [])
    data.setdefault("strong_points", [])
    return data


async def generate_interview_questions(profile: dict, opportunity: dict) -> dict:
    system = (
        "You are a senior interviewer prep coach. Generate role-specific interview questions. "
        "Return ONLY JSON. Schema: "
        "{ technical: string[] (6 questions), "
        "  hr: string[] (5 questions), "
        "  resume: string[] (4 questions), "
        "  project: string[] (4 questions) }"
    )
    chat = _new_chat(system)
    payload = {
        "role": opportunity.get("title"),
        "company": opportunity.get("company"),
        "skills_required": opportunity.get("skills_required", []),
        "candidate_skills": profile.get("skills", []),
        "candidate_projects": profile.get("projects", []),
    }
    msg = UserMessage(text=f"Generate questions. JSON only.\n\n{json.dumps(payload)}")
    raw = await chat.send_message(msg)
    data = _extract_json(raw) or {}
    for k in ("technical", "hr", "resume", "project"):
        data.setdefault(k, [])
    return data


async def career_chat(profile: dict, history: list, user_message: str) -> str:
    system = (
        "You are StudentOS Career Copilot - a sharp, concise career mentor for students. "
        "Always ground answers in the student's profile. Be direct, actionable, and friendly. "
        "Use short paragraphs and bullet points. Never invent jobs that don't exist. "
        f"\n\nSTUDENT PROFILE:\n{json.dumps(profile, default=str)[:4000]}"
    )
    session_id = profile.get("user_id") or str(uuid.uuid4())
    chat = _new_chat(system, session_id=f"copilot-{session_id}")
    # Replay history for context
    context = ""
    for turn in history[-6:]:
        role = turn.get("role")
        content = turn.get("content", "")
        if role == "user":
            context += f"User: {content}\n"
        elif role == "assistant":
            context += f"Assistant: {content}\n"
    final_input = f"{context}User: {user_message}\nAssistant:"
    msg = UserMessage(text=final_input)
    raw = await chat.send_message(msg)
    return (raw or "").strip()


async def today_priorities(profile: dict, applications: list, top_opportunities: list) -> dict:
    system = (
        "You are an AI productivity agent for a student's career dashboard. "
        "Produce a SHORT prioritized action list for TODAY. Return ONLY JSON. Schema: "
        "{ priorities: [{ title: string, reason: string, urgency: 'high'|'medium'|'low' }] } "
        "Max 4 items. Be concrete and actionable."
    )
    chat = _new_chat(system)
    payload = {
        "profile_skills": profile.get("skills", []),
        "applications": [
            {"company": a.get("company"), "title": a.get("title"), "stage": a.get("stage")}
            for a in applications
        ][:10],
        "top_opportunities": [
            {
                "title": o.get("title"),
                "company": o.get("company"),
                "deadline": o.get("deadline"),
                "match": o.get("overall_score"),
            }
            for o in top_opportunities
        ][:5],
    }
    msg = UserMessage(text=f"Generate today's priorities. JSON only.\n\n{json.dumps(payload, default=str)}")
    raw = await chat.send_message(msg)
    data = _extract_json(raw) or {}
    data.setdefault("priorities", [])
    return data
