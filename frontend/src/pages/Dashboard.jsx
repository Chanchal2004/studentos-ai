import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { StatTile, Section, Pill, Empty } from "@/components/ui-bits";
import OpportunityCard from "@/components/OpportunityCard";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, AlertCircle, TrendingUp, ArrowRight } from "lucide-react";

export default function Dashboard() {
    const { user } = useAuth();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get("/dashboard")
            .then((r) => setData(r.data))
            .catch(() => setData(null))
            .finally(() => setLoading(false));
    }, []);

    if (loading) {
        return (
            <div className="flex items-center gap-3 text-white/50 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading your career snapshot…
            </div>
        );
    }

    if (!data?.has_profile) {
        return (
            <div className="fade-up">
                <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tighter">
                    Hi, {user?.name?.split(" ")[0] || "there"} 👋
                </h1>
                <p className="text-white/50 mt-2 mb-8">
                    Let&apos;s build your career profile.
                </p>
                <Empty
                    testid="dashboard-no-profile"
                    title="Upload your resume to unlock everything"
                    hint="StudentOS uses your resume to score every opportunity, surface gaps, and tell you what to do next."
                    action={
                        <Link
                            data-testid="dashboard-upload-cta"
                            to="/app/profile"
                            className="inline-flex items-center gap-2 bg-amber text-black hover:bg-amber-dark px-4 py-2 rounded-md text-sm font-medium"
                        >
                            Upload Resume <ArrowRight className="h-4 w-4" />
                        </Link>
                    }
                />
            </div>
        );
    }

    return (
        <div className="space-y-10">
            <div className="fade-up">
                <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber">
                    Career Overview
                </div>
                <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tighter mt-2">
                    Welcome back, {user?.name?.split(" ")[0] || "there"}.
                </h1>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatTile
                    label="Profile"
                    value={`${data.profile_completion}%`}
                    hint="Completion"
                    testid="stat-profile-completion"
                />
                <StatTile
                    label="Applications"
                    value={data.applications_count}
                    hint="Total tracked"
                    testid="stat-applications"
                />
                <StatTile
                    label="Interviews"
                    value={data.interviews_count}
                    hint="Scheduled"
                    testid="stat-interviews"
                />
                <StatTile
                    label="Opportunities"
                    value={data.active_opportunities}
                    hint="In database"
                    testid="stat-active-opps"
                />
            </div>

            <Section
                title="AI Career Navigator"
                subtitle="Today's top 5 opportunities scored against your profile."
                action={
                    <Link
                        data-testid="dashboard-view-all-opps"
                        to="/app/opportunities"
                        className="text-xs text-white/60 hover:text-white inline-flex items-center gap-1"
                    >
                        View all <ArrowRight className="h-3 w-3" />
                    </Link>
                }
            >
                {data.top_opportunities?.length ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {data.top_opportunities.map((opp) => (
                            <OpportunityCard key={opp.id} opp={opp} showMatch />
                        ))}
                    </div>
                ) : (
                    <Empty title="No opportunities to score yet" hint="Refresh in a moment." />
                )}
            </Section>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Section title="Today's Priorities" className="lg:col-span-2">
                    {data.priorities?.length ? (
                        <ul className="space-y-3">
                            {data.priorities.map((p, i) => (
                                <li
                                    key={i}
                                    data-testid={`priority-item-${i}`}
                                    className="bg-ink-900 border border-white/5 rounded-lg p-5 flex items-start gap-4"
                                >
                                    <div className={`mt-0.5 h-2 w-2 rounded-full ${p.urgency === "high" ? "bg-rose-400 pulse-amber" : p.urgency === "medium" ? "bg-amber" : "bg-emerald-400"}`} />
                                    <div className="flex-1">
                                        <div className="font-medium">{p.title}</div>
                                        <div className="text-sm text-white/50 mt-1">{p.reason}</div>
                                    </div>
                                    <Pill tone={p.urgency === "high" ? "red" : p.urgency === "medium" ? "amber" : "green"}>
                                        {p.urgency}
                                    </Pill>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Empty title="No urgent items right now" hint="You're all caught up." />
                    )}
                </Section>

                <Section title="Skill Gaps">
                    {data.skill_gap?.length ? (
                        <div className="bg-ink-900 border border-white/5 rounded-lg p-6">
                            <div className="flex items-center gap-2 text-sm text-white/70 mb-4">
                                <AlertCircle className="h-4 w-4 text-amber" />
                                Most-requested skills you're missing
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {data.skill_gap.map((s) => (
                                    <Pill key={s} tone="amber">
                                        {s}
                                    </Pill>
                                ))}
                            </div>
                            <div className="mt-5 text-xs text-white/40 flex items-center gap-1.5">
                                <TrendingUp className="h-3 w-3" />
                                Add these to boost match scores
                            </div>
                        </div>
                    ) : (
                        <Empty title="Nicely done" hint="Top opps don&apos;t show major gaps." />
                    )}
                </Section>
            </div>
        </div>
    );
}
