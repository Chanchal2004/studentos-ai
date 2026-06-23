import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { Pill } from "@/components/ui-bits";
import { ArrowUpRight, MapPin, Calendar, Briefcase, Trophy, GraduationCap, Building2 } from "lucide-react";

const typeIcon = {
    job: Briefcase,
    internship: GraduationCap,
    hackathon: Trophy,
    competition: Trophy,
};

export default function OpportunityCard({ opp, showMatch = false }) {
    const Icon = typeIcon[opp.type] || Building2;
    const elig = opp.eligibility;
    const eligPill = useMemo(() => {
        if (!elig) return null;
        if (elig.status === "eligible") return <Pill tone="green">Eligible</Pill>;
        if (elig.status === "partial") return <Pill tone="amber">Partial</Pill>;
        if (elig.status === "not_eligible") return <Pill tone="red">Not Eligible</Pill>;
        return null;
    }, [elig]);

    const matchScore = showMatch && opp.match ? opp.match.overall_score : null;
    const rec = opp.match?.recommendation;
    const recColor =
        rec === "apply" ? "green" : rec === "improve" ? "amber" : rec === "skip" ? "red" : "neutral";
    const recLabel =
        rec === "apply" ? "Apply Now" : rec === "improve" ? "Improve First" : rec === "skip" ? "Skip" : null;

    return (
        <Link
            to={`/app/opportunities/${opp.id}`}
            data-testid={`opportunity-card-${opp.id}`}
            className="block bg-ink-900 border border-white/5 rounded-lg p-5 beam-border hover:bg-white/[0.02] transition"
        >
            <div className="flex items-start gap-4">
                <div className="h-10 w-10 rounded-md bg-white/[0.06] flex items-center justify-center shrink-0">
                    <Icon className="h-5 w-5 text-white/70" strokeWidth={1.5} />
                </div>
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <div className="font-display text-base font-medium tracking-tight truncate">
                                {opp.title}
                            </div>
                            <div className="text-sm text-white/50 truncate">{opp.company}</div>
                        </div>
                        {matchScore != null && (
                            <div className="text-right shrink-0">
                                <div className="font-display text-xl font-medium text-amber leading-none">
                                    {matchScore}%
                                </div>
                                <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40 mt-1">
                                    match
                                </div>
                            </div>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-3 text-xs text-white/50">
                        <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3" strokeWidth={1.5} />
                            {opp.location}
                        </span>
                        {opp.deadline && (
                            <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3 w-3" strokeWidth={1.5} />
                                {new Date(opp.deadline).toLocaleDateString(undefined, {
                                    month: "short",
                                    day: "numeric",
                                })}
                            </span>
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        <Pill>{opp.type}</Pill>
                        {eligPill}
                        {recLabel && <Pill tone={recColor}>{recLabel}</Pill>}
                        {opp.remote && <Pill>Remote</Pill>}
                    </div>
                </div>
                <ArrowUpRight className="h-4 w-4 text-white/30 shrink-0" />
            </div>
        </Link>
    );
}
