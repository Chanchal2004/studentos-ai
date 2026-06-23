import React, { useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { Pill, Empty } from "@/components/ui-bits";
import { Loader2, Sparkles, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

export default function JDAnalyzer() {
    const [jd, setJd] = useState("");
    const [result, setResult] = useState(null);
    const [busy, setBusy] = useState(false);

    const run = async () => {
        if (jd.trim().length < 20) {
            toast.error("Paste a longer JD");
            return;
        }
        setBusy(true);
        try {
            const { data } = await api.post("/jd/analyze", { jd_text: jd });
            setResult(data);
        } catch (e) {
            toast.error(formatApiError(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-8">
            <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber">
                    JD Analyzer
                </div>
                <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tighter mt-2">
                    Paste any JD. Get ATS feedback.
                </h1>
                <p className="text-sm text-white/50 mt-2">
                    AI compares the JD against your profile and tells you what to fix.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-3">
                    <textarea
                        data-testid="jd-textarea"
                        value={jd}
                        onChange={(e) => setJd(e.target.value)}
                        rows={18}
                        placeholder="Paste the full job description here…"
                        className="w-full bg-ink-900 border border-white/10 rounded-md p-4 text-sm focus:border-amber focus:outline-none font-mono"
                    />
                    <button
                        data-testid="jd-analyze-btn"
                        onClick={run}
                        disabled={busy}
                        className="inline-flex items-center gap-2 bg-amber text-black hover:bg-amber-dark disabled:opacity-50 px-4 py-2 rounded-md text-sm font-medium"
                    >
                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        Analyze
                    </button>
                </div>
                <div>
                    {!result && !busy && (
                        <Empty
                            title="Awaiting analysis"
                            hint="Paste a JD on the left and click Analyze."
                            testid="jd-empty"
                        />
                    )}
                    {busy && (
                        <div className="bg-ink-900 border border-white/5 rounded-lg p-12 text-center">
                            <Loader2 className="h-6 w-6 animate-spin mx-auto text-amber" />
                            <div className="text-sm text-white/60 mt-3">Reading the JD…</div>
                        </div>
                    )}
                    {result && (
                        <div className="space-y-4 fade-up">
                            <div className="bg-ink-900 border border-white/5 rounded-lg p-6">
                                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
                                    Resume Match
                                </div>
                                <div className="font-display text-5xl font-medium text-amber leading-none mt-3">
                                    {result.resume_match_score}%
                                </div>
                            </div>

                            <Block title="Missing Skills" items={result.missing_skills} tone="amber" />
                            <Block title="Missing Keywords" items={result.missing_keywords} tone="neutral" />
                            <BulletBlock title="ATS Suggestions" items={result.ats_suggestions} icon={AlertTriangle} />
                            <BulletBlock title="Resume Improvements" items={result.resume_improvements} icon={AlertTriangle} />
                            <BulletBlock title="Strong Points" items={result.strong_points} icon={CheckCircle2} positive />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

function Block({ title, items, tone }) {
    if (!items?.length) return null;
    return (
        <div className="bg-ink-900 border border-white/5 rounded-lg p-6">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3">{title}</div>
            <div className="flex flex-wrap gap-2">
                {items.map((s, i) => (
                    <Pill key={i} tone={tone}>{s}</Pill>
                ))}
            </div>
        </div>
    );
}

function BulletBlock({ title, items, icon: Icon, positive }) {
    if (!items?.length) return null;
    return (
        <div className="bg-ink-900 border border-white/5 rounded-lg p-6">
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mb-3">{title}</div>
            <ul className="space-y-2 text-sm text-white/80">
                {items.map((s, i) => (
                    <li key={i} className="flex gap-2">
                        <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${positive ? "text-emerald-400" : "text-amber"}`} strokeWidth={1.5} />
                        <span>{s}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
