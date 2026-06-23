import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api, formatApiError } from "@/lib/api";
import { Section, Pill } from "@/components/ui-bits";
import { Loader2, ArrowLeft, ExternalLink, BookmarkPlus, MessageCircle, Calendar, MapPin, IndianRupee, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

export default function OpportunityDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [opp, setOpp] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [interview, setInterview] = useState(null);
    const [interviewBusy, setInterviewBusy] = useState(false);

    useEffect(() => {
        setLoading(true);
        api.get(`/opportunities/${id}`)
            .then((r) => setOpp(r.data))
            .finally(() => setLoading(false));
    }, [id]);

    const save = async (stage) => {
        setSaving(true);
        try {
            await api.post("/applications", { opportunity_id: id, stage });
            toast.success(stage === "saved" ? "Saved to tracker" : `Marked as ${stage}`);
        } catch (e) {
            toast.error(formatApiError(e));
        } finally {
            setSaving(false);
        }
    };

    const genInterview = async () => {
        setInterviewBusy(true);
        try {
            const { data } = await api.post(`/interview/${id}`);
            setInterview(data.questions);
        } catch (e) {
            toast.error(formatApiError(e));
        } finally {
            setInterviewBusy(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center gap-2 text-white/50 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
        );
    }
    if (!opp) return <div className="text-white/50">Opportunity not found.</div>;

    const elig = opp.eligibility || {};
    const match = opp.match;
    const rec = match?.recommendation;
    const recColor = rec === "apply" ? "green" : rec === "improve" ? "amber" : "red";
    const recLabel = rec === "apply" ? "Apply Now" : rec === "improve" ? "Improve First" : rec === "skip" ? "Skip" : "—";
    const score = match?.overall_score ?? 0;

    return (
        <div className="space-y-8">
            <button
                onClick={() => navigate(-1)}
                data-testid="opp-back-btn"
                className="text-xs text-white/50 hover:text-white inline-flex items-center gap-1"
            >
                <ArrowLeft className="h-3 w-3" /> Back
            </button>

            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-6">
                <div className="space-y-3 max-w-3xl">
                    <div className="flex items-center gap-2 flex-wrap">
                        <Pill>{opp.type}</Pill>
                        {opp.remote && <Pill>Remote</Pill>}
                    </div>
                    <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tighter">
                        {opp.title}
                    </h1>
                    <div className="text-lg text-white/70">{opp.company}</div>
                    <div className="flex flex-wrap gap-4 text-sm text-white/50">
                        <span className="inline-flex items-center gap-1.5">
                            <MapPin className="h-4 w-4" /> {opp.location}
                        </span>
                        {opp.deadline && (
                            <span className="inline-flex items-center gap-1.5">
                                <Calendar className="h-4 w-4" />
                                Apply by {new Date(opp.deadline).toLocaleDateString()}
                            </span>
                        )}
                        {(opp.stipend || opp.salary || opp.prize) && (
                            <span className="inline-flex items-center gap-1.5">
                                <IndianRupee className="h-4 w-4" />
                                {opp.stipend || opp.salary || opp.prize}
                            </span>
                        )}
                    </div>
                </div>

                {match && (
                    <div data-testid="opp-match-card" className="bg-ink-900 border border-white/5 rounded-lg p-6 w-full md:w-72 shrink-0">
                        <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
                            Match Score
                        </div>
                        <div className="font-display text-5xl font-medium text-amber leading-none mt-3">
                            {score}%
                        </div>
                        <div className="mt-4">
                            <Pill tone={recColor} className="text-sm px-3 py-1">{recLabel}</Pill>
                        </div>
                        {match.reason && (
                            <p className="text-xs text-white/60 mt-4 leading-relaxed">{match.reason}</p>
                        )}
                    </div>
                )}
            </div>

            <div className="flex flex-wrap gap-3">
                <a
                    data-testid="opp-apply-btn"
                    href={opp.apply_url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => save("applied")}
                    className="inline-flex items-center gap-2 bg-amber text-black hover:bg-amber-dark px-4 py-2.5 rounded-md text-sm font-medium"
                >
                    <ExternalLink className="h-4 w-4" /> Apply Now
                </a>
                <button
                    data-testid="opp-save-btn"
                    onClick={() => save("saved")}
                    disabled={saving}
                    className="inline-flex items-center gap-2 border border-white/10 hover:bg-white/[0.04] px-4 py-2.5 rounded-md text-sm"
                >
                    <BookmarkPlus className="h-4 w-4" /> Save to Tracker
                </button>
                <button
                    data-testid="opp-interview-btn"
                    onClick={genInterview}
                    disabled={interviewBusy}
                    className="inline-flex items-center gap-2 border border-white/10 hover:bg-white/[0.04] px-4 py-2.5 rounded-md text-sm"
                >
                    {interviewBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageCircle className="h-4 w-4" />}
                    Generate Interview Qs
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Section title="Description" className="lg:col-span-2">
                    <div className="bg-ink-900 border border-white/5 rounded-lg p-6 text-sm leading-relaxed text-white/80">
                        {opp.description}
                    </div>
                    {opp.responsibilities?.length > 0 && (
                        <div className="bg-ink-900 border border-white/5 rounded-lg p-6 mt-4">
                            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3">
                                Responsibilities
                            </div>
                            <ul className="space-y-2 text-sm text-white/80">
                                {opp.responsibilities.map((r, i) => (
                                    <li key={i} className="flex gap-2">
                                        <span className="text-amber">→</span> {r}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </Section>

                <div className="space-y-6">
                    <div data-testid="opp-eligibility-card" className="bg-ink-900 border border-white/5 rounded-lg p-6">
                        <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3">
                            Eligibility
                        </div>
                        <Pill tone={elig.status === "eligible" ? "green" : elig.status === "partial" ? "amber" : "red"} className="text-sm">
                            {elig.status === "eligible" ? "Eligible" : elig.status === "partial" ? "Partially Eligible" : elig.status === "not_eligible" ? "Not Eligible" : "Unknown"}
                        </Pill>
                        <div className="mt-4 space-y-2 text-sm">
                            {elig.reasons_ok?.map((r, i) => (
                                <div key={`ok-${i}`} className="flex gap-2 text-white/70">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" /> {r}
                                </div>
                            ))}
                            {elig.reasons_partial?.map((r, i) => (
                                <div key={`pt-${i}`} className="flex gap-2 text-white/70">
                                    <AlertTriangle className="h-4 w-4 text-amber shrink-0 mt-0.5" /> {r}
                                </div>
                            ))}
                            {elig.reasons_fail?.map((r, i) => (
                                <div key={`fl-${i}`} className="flex gap-2 text-white/70">
                                    <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" /> {r}
                                </div>
                            ))}
                        </div>
                    </div>

                    {match?.skill_breakdown?.length > 0 && (
                        <div className="bg-ink-900 border border-white/5 rounded-lg p-6">
                            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mb-4">
                                Skill Match
                            </div>
                            <div className="space-y-3">
                                {match.skill_breakdown.map((s, i) => (
                                    <div key={i}>
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className={s.have ? "text-white" : "text-white/50"}>{s.skill}</span>
                                            <span className="font-mono text-white/60">{s.score}%</span>
                                        </div>
                                        <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full ${s.have ? "bg-amber" : "bg-white/20"}`}
                                                style={{ width: `${s.score}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    <div className="bg-ink-900 border border-white/5 rounded-lg p-6">
                        <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3">
                            Required Skills
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                            {opp.skills_required?.map((s) => (
                                <Pill key={s}>{s}</Pill>
                            ))}
                        </div>
                        {opp.skills_preferred?.length > 0 && (
                            <>
                                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mt-5 mb-3">
                                    Preferred
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {opp.skills_preferred.map((s) => (
                                        <Pill key={s}>{s}</Pill>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {interview && (
                <Section title="Interview Prep" subtitle="Tailored questions generated by AI">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {[
                            ["Technical", interview.technical],
                            ["HR / Behavioral", interview.hr],
                            ["Resume", interview.resume],
                            ["Projects", interview.project],
                        ].map(([label, qs]) => (
                            <div key={label} className="bg-ink-900 border border-white/5 rounded-lg p-6">
                                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-amber mb-3">
                                    {label}
                                </div>
                                <ul className="space-y-2 text-sm text-white/80">
                                    {qs?.map((q, i) => (
                                        <li key={i} className="flex gap-2">
                                            <span className="text-white/30 font-mono">{String(i + 1).padStart(2, "0")}</span>
                                            <span>{q}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </Section>
            )}
        </div>
    );
}
