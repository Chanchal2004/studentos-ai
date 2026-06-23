import React, { useEffect, useRef, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { Section, Pill, Empty } from "@/components/ui-bits";
import { useAuth } from "@/contexts/AuthContext";
import { Upload, Loader2, FileText, Sparkles, RefreshCw } from "lucide-react";
import { toast } from "sonner";

const SAMPLE_RESUME = `Ada Lovelace
ada@example.edu | +91-9000000000 | Bangalore, India
B.Tech Computer Science, IIT Bangalore | Graduating 2026 | CGPA: 8.7

Skills: Python, SQL, React, JavaScript, TypeScript, Machine Learning, PyTorch, Data Structures, Algorithms, Git, Docker

Projects:
- AI Code Reviewer: Built a static analyzer using Python and OpenAI APIs. 1.2k GitHub stars.
- Real-time chat app: React + Node.js + WebSockets. 500 DAUs in college.

Experience:
- ML Intern @ Sarvam AI (Summer 2025): Trained NER models for 5 Indic languages.

Certifications: AWS Cloud Practitioner, Google Data Analytics

Interests: LLMs, distributed systems, climbing`;

export default function Profile() {
    const { refresh } = useAuth();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [textMode, setTextMode] = useState(false);
    const [text, setText] = useState("");
    const fileRef = useRef(null);

    const load = () => {
        setLoading(true);
        api.get("/profile")
            .then((r) => setProfile(r.data))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        load();
    }, []);

    const upload = async (file) => {
        setBusy(true);
        try {
            const form = new FormData();
            form.append("file", file);
            const { data } = await api.post("/profile/upload-resume", form, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            setProfile(data);
            await refresh();
            toast.success("Profile generated");
        } catch (e) {
            toast.error(formatApiError(e));
        } finally {
            setBusy(false);
        }
    };

    const fromText = async () => {
        setBusy(true);
        try {
            const { data } = await api.post("/profile/from-text", { text });
            setProfile(data);
            await refresh();
            toast.success("Profile generated");
            setTextMode(false);
        } catch (e) {
            toast.error(formatApiError(e));
        } finally {
            setBusy(false);
        }
    };

    const onFile = (e) => {
        const f = e.target.files?.[0];
        if (f) upload(f);
    };

    const onDrop = (e) => {
        e.preventDefault();
        const f = e.dataTransfer.files?.[0];
        if (f) upload(f);
    };

    if (loading) {
        return (
            <div className="flex items-center gap-2 text-white/50 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading profile…
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber">
                    Career Profile
                </div>
                <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tighter mt-2">
                    Your AI-extracted profile
                </h1>
                <p className="text-sm text-white/50 mt-2">
                    Upload your resume. AI extracts everything needed to power match scores.
                </p>
            </div>

            {!profile ? (
                <div className="space-y-4">
                    {!textMode ? (
                        <div
                            data-testid="resume-upload-zone"
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={onDrop}
                            onClick={() => fileRef.current?.click()}
                            className="border-2 border-dashed border-white/10 hover:border-amber rounded-lg p-12 text-center cursor-pointer bg-ink-900 transition-colors"
                        >
                            <Upload className="h-8 w-8 text-amber mx-auto mb-4" strokeWidth={1.5} />
                            <div className="font-display text-lg font-medium">
                                Drop your resume here
                            </div>
                            <div className="text-sm text-white/50 mt-1">
                                or click to browse · PDF or .txt
                            </div>
                            <input
                                ref={fileRef}
                                data-testid="resume-file-input"
                                type="file"
                                accept=".pdf,.txt"
                                className="hidden"
                                onChange={onFile}
                            />
                            {busy && (
                                <div className="mt-6 inline-flex items-center gap-2 text-sm text-white/60">
                                    <Loader2 className="h-4 w-4 animate-spin" /> Parsing with Gemini…
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <textarea
                                data-testid="resume-text-input"
                                value={text}
                                onChange={(e) => setText(e.target.value)}
                                rows={14}
                                placeholder="Paste your resume text here…"
                                className="w-full bg-ink-900 border border-white/10 rounded-md p-4 text-sm focus:border-amber focus:outline-none font-mono"
                            />
                            <div className="flex gap-2">
                                <button
                                    data-testid="resume-text-submit"
                                    onClick={fromText}
                                    disabled={busy || text.length < 30}
                                    className="inline-flex items-center gap-2 bg-amber text-black hover:bg-amber-dark disabled:opacity-50 px-4 py-2 rounded-md text-sm font-medium"
                                >
                                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                                    Generate Profile
                                </button>
                                <button
                                    data-testid="resume-text-sample"
                                    onClick={() => setText(SAMPLE_RESUME)}
                                    className="text-sm text-white/60 hover:text-white px-4 py-2"
                                >
                                    Use sample
                                </button>
                            </div>
                        </div>
                    )}
                    <button
                        data-testid="resume-toggle-text-mode"
                        onClick={() => setTextMode((v) => !v)}
                        className="text-xs text-white/50 hover:text-white inline-flex items-center gap-1.5"
                    >
                        <FileText className="h-3 w-3" />
                        {textMode ? "Use file upload instead" : "Or paste resume text"}
                    </button>
                </div>
            ) : (
                <div className="space-y-6">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm text-white/50">
                            <Sparkles className="h-4 w-4 text-amber" /> Extracted with Gemini AI
                        </div>
                        <button
                            data-testid="resume-re-upload"
                            onClick={() => setProfile(null)}
                            className="inline-flex items-center gap-1.5 text-xs text-white/60 hover:text-white"
                        >
                            <RefreshCw className="h-3 w-3" /> Re-upload
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <InfoTile label="Name" value={profile.name} />
                        <InfoTile label="University" value={profile.university} />
                        <InfoTile label="Degree" value={profile.degree} />
                        <InfoTile label="Graduation" value={profile.graduation_year} />
                        <InfoTile label="CGPA" value={profile.cgpa} />
                        <InfoTile label="Location" value={profile.location} />
                    </div>

                    <Section title="Skills">
                        <div className="bg-ink-900 border border-white/5 rounded-lg p-6 flex flex-wrap gap-2">
                            {profile.skills?.length ? (
                                profile.skills.map((s) => <Pill key={s} tone="amber">{s}</Pill>)
                            ) : (
                                <span className="text-white/40 text-sm">None extracted</span>
                            )}
                        </div>
                    </Section>

                    {profile.target_roles?.length > 0 && (
                        <Section title="Target Roles">
                            <div className="bg-ink-900 border border-white/5 rounded-lg p-6 flex flex-wrap gap-2">
                                {profile.target_roles.map((r) => (
                                    <Pill key={r}>{r}</Pill>
                                ))}
                            </div>
                        </Section>
                    )}

                    {profile.projects?.length > 0 && (
                        <Section title="Projects">
                            <div className="space-y-3">
                                {profile.projects.map((p, i) => (
                                    <div key={i} className="bg-ink-900 border border-white/5 rounded-lg p-5">
                                        <div className="font-medium">{p.name}</div>
                                        <div className="text-sm text-white/60 mt-1">{p.description}</div>
                                        {p.tech?.length > 0 && (
                                            <div className="flex flex-wrap gap-1.5 mt-3">
                                                {p.tech.map((t) => (
                                                    <Pill key={t}>{t}</Pill>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </Section>
                    )}

                    {profile.experience?.length > 0 && (
                        <Section title="Experience">
                            <div className="space-y-3">
                                {profile.experience.map((e, i) => (
                                    <div key={i} className="bg-ink-900 border border-white/5 rounded-lg p-5">
                                        <div className="font-medium">{e.role} <span className="text-white/40 font-normal">@ {e.company}</span></div>
                                        <div className="text-xs text-white/40 mt-1 font-mono">{e.duration}</div>
                                        <div className="text-sm text-white/60 mt-2">{e.description}</div>
                                    </div>
                                ))}
                            </div>
                        </Section>
                    )}
                </div>
            )}
        </div>
    );
}

function InfoTile({ label, value }) {
    return (
        <div className="bg-ink-900 border border-white/5 rounded-lg p-4">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">{label}</div>
            <div className="mt-2 font-medium text-sm">{value || <span className="text-white/30">—</span>}</div>
        </div>
    );
}
