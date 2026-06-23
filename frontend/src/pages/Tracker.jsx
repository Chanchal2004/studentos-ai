import React, { useEffect, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { Section, Empty, Pill } from "@/components/ui-bits";
import { Loader2, GripVertical, Trash2 } from "lucide-react";
import { toast } from "sonner";

const STAGES = [
    { key: "saved", label: "Saved" },
    { key: "applied", label: "Applied" },
    { key: "assessment", label: "Assessment" },
    { key: "interview", label: "Interview" },
    { key: "shortlisted", label: "Shortlisted" },
    { key: "offer", label: "Offer" },
];

export default function Tracker() {
    const [apps, setApps] = useState([]);
    const [loading, setLoading] = useState(true);
    const [dragId, setDragId] = useState(null);

    const load = () => {
        setLoading(true);
        api.get("/applications")
            .then((r) => setApps(r.data))
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        load();
    }, []);

    const move = async (id, stage) => {
        // optimistic
        setApps((prev) => prev.map((a) => (a.id === id ? { ...a, stage } : a)));
        try {
            await api.patch(`/applications/${id}`, { stage });
        } catch (e) {
            toast.error(formatApiError(e));
            load();
        }
    };

    const remove = async (id) => {
        if (!window.confirm("Remove from tracker?")) return;
        try {
            await api.delete(`/applications/${id}`);
            setApps((prev) => prev.filter((a) => a.id !== id));
        } catch (e) {
            toast.error(formatApiError(e));
        }
    };

    if (loading) {
        return (
            <div className="flex items-center gap-2 text-white/50 text-sm">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading tracker…
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber">
                    Application Tracker
                </div>
                <h1 className="font-display text-3xl md:text-4xl font-medium tracking-tighter mt-2">
                    Your application pipeline
                </h1>
                <p className="text-sm text-white/50 mt-2">
                    Drag cards across stages. {apps.length} application{apps.length === 1 ? "" : "s"} tracked.
                </p>
            </div>

            {apps.length === 0 ? (
                <Empty
                    testid="tracker-empty"
                    title="No applications yet"
                    hint="Save opportunities from the Opportunities feed."
                />
            ) : (
                <div className="overflow-x-auto -mx-4 px-4">
                    <div className="flex gap-4 min-w-max pb-4">
                        {STAGES.map((s) => {
                            const list = apps.filter((a) => a.stage === s.key);
                            return (
                                <div
                                    key={s.key}
                                    data-testid={`kanban-column-${s.key}`}
                                    className="w-72 shrink-0"
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={() => {
                                        if (dragId) move(dragId, s.key);
                                        setDragId(null);
                                    }}
                                >
                                    <div className="flex items-center justify-between mb-3 px-1">
                                        <div className="text-xs font-mono uppercase tracking-[0.2em] text-white/60">
                                            {s.label}
                                        </div>
                                        <div className="text-[10px] font-mono text-white/40">{list.length}</div>
                                    </div>
                                    <div className="space-y-2 min-h-[200px]">
                                        {list.map((a) => (
                                            <div
                                                key={a.id}
                                                data-testid={`kanban-card-${a.id}`}
                                                draggable
                                                onDragStart={() => setDragId(a.id)}
                                                className="bg-ink-800 border border-white/10 rounded-lg p-4 cursor-grab active:cursor-grabbing beam-border"
                                            >
                                                <div className="flex items-start gap-2">
                                                    <GripVertical className="h-3 w-3 text-white/30 mt-1.5 shrink-0" />
                                                    <div className="flex-1 min-w-0">
                                                        <div className="text-sm font-medium truncate">{a.title}</div>
                                                        <div className="text-xs text-white/50 truncate">{a.company}</div>
                                                        <div className="mt-2">
                                                            <Pill>{a.type}</Pill>
                                                        </div>
                                                    </div>
                                                    <button
                                                        data-testid={`kanban-delete-${a.id}`}
                                                        onClick={() => remove(a.id)}
                                                        className="text-white/30 hover:text-rose-400"
                                                    >
                                                        <Trash2 className="h-3 w-3" />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                        {list.length === 0 && (
                                            <div className="text-xs text-white/30 italic px-2 py-3 border border-dashed border-white/5 rounded-md text-center">
                                                Drop here
                                            </div>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
