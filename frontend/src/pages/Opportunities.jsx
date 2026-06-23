import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Section, Empty } from "@/components/ui-bits";
import OpportunityCard from "@/components/OpportunityCard";
import { Loader2, Search } from "lucide-react";

const TYPES = [
    { key: "all", label: "All" },
    { key: "internship", label: "Internships" },
    { key: "job", label: "Jobs" },
    { key: "hackathon", label: "Hackathons" },
    { key: "competition", label: "Competitions" },
];

export default function Opportunities() {
    const [items, setItems] = useState([]);
    const [type, setType] = useState("all");
    const [q, setQ] = useState("");
    const [loading, setLoading] = useState(true);

    const load = (t, query) => {
        setLoading(true);
        const params = {};
        if (t && t !== "all") params.type = t;
        if (query) params.q = query;
        api.get("/opportunities", { params })
            .then((r) => setItems(r.data))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        load(type, q);
    }, [type]);// eslint-disable-line react-hooks/exhaustive-deps

    return (
        <div className="space-y-8">
            <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber">
                    Opportunity Feed
                </div>
                <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tighter mt-2">
                    Find your fit.
                </h1>
                <p className="text-white/50 mt-2 text-sm">
                    Every opportunity is auto-checked against your profile.
                </p>
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                    {TYPES.map((t) => (
                        <button
                            key={t.key}
                            data-testid={`opp-filter-${t.key}`}
                            onClick={() => setType(t.key)}
                            className={`px-3 py-1.5 rounded-md text-xs font-mono uppercase tracking-[0.15em] border transition ${
                                type === t.key
                                    ? "bg-amber text-black border-amber"
                                    : "bg-transparent text-white/60 border-white/10 hover:text-white hover:border-white/20"
                            }`}
                        >
                            {t.label}
                        </button>
                    ))}
                </div>
                <form
                    className="md:ml-auto relative w-full md:w-72"
                    onSubmit={(e) => {
                        e.preventDefault();
                        load(type, q);
                    }}
                >
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40" />
                    <input
                        data-testid="opp-search-input"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Search company or role…"
                        className="w-full bg-ink-900 border border-white/10 rounded-md pl-9 pr-3 py-2 text-sm focus:border-amber focus:outline-none"
                    />
                </form>
            </div>

            <Section title={`${items.length} opportunities`} subtitle="Sorted by upcoming deadline.">
                {loading ? (
                    <div className="flex items-center gap-2 text-sm text-white/50">
                        <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                    </div>
                ) : items.length === 0 ? (
                    <Empty title="No opportunities found" hint="Try a different filter." />
                ) : (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {items.map((opp) => (
                            <OpportunityCard key={opp.id} opp={opp} />
                        ))}
                    </div>
                )}
            </Section>
        </div>
    );
}
