import React, { useEffect, useRef, useState } from "react";
import { api, formatApiError } from "@/lib/api";
import { Empty } from "@/components/ui-bits";
import { Send, Loader2, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";

const SUGGESTIONS = [
    "Which opportunity should I prioritize this week?",
    "What skills should I learn next?",
    "Why is my match low for the Google internship?",
    "How can I improve my resume for product roles?",
];

export default function Copilot() {
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const scrollRef = useRef(null);

    const load = async () => {
        try {
            const { data } = await api.get("/copilot/history");
            setMessages(data);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }, [messages, busy]);

    const send = async (text) => {
        const msg = (text ?? input).trim();
        if (!msg) return;
        setInput("");
        setBusy(true);
        const optimistic = { id: `t-${Date.now()}`, role: "user", content: msg };
        setMessages((m) => [...m, optimistic]);
        try {
            const { data } = await api.post("/copilot/chat", { message: msg });
            setMessages((m) => [
                ...m,
                { id: `r-${Date.now()}`, role: "assistant", content: data.reply },
            ]);
        } catch (e) {
            toast.error(formatApiError(e));
            setMessages((m) => m.filter((x) => x.id !== optimistic.id));
        } finally {
            setBusy(false);
        }
    };

    const clear = async () => {
        if (!window.confirm("Clear chat history?")) return;
        await api.delete("/copilot/history");
        setMessages([]);
    };

    return (
        <div className="h-[calc(100vh-5rem)] flex flex-col">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber">
                        Career Copilot
                    </div>
                    <h1 className="font-display text-2xl md:text-3xl font-medium tracking-tighter mt-1">
                        Ask anything about your career.
                    </h1>
                </div>
                {messages.length > 0 && (
                    <button
                        data-testid="copilot-clear-btn"
                        onClick={clear}
                        className="text-xs text-white/50 hover:text-white inline-flex items-center gap-1.5"
                    >
                        <Trash2 className="h-3 w-3" /> Clear
                    </button>
                )}
            </div>

            <div
                ref={scrollRef}
                className="flex-1 overflow-y-auto bg-ink-900 border border-white/5 rounded-lg p-6 space-y-4"
            >
                {loading ? (
                    <div className="text-sm text-white/40">Loading…</div>
                ) : messages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center">
                        <Sparkles className="h-8 w-8 text-amber mb-4" />
                        <div className="font-display text-lg">Your AI career mentor</div>
                        <div className="text-sm text-white/50 mt-2 max-w-md">
                            Grounded in your profile and applications. Ask anything.
                        </div>
                        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-2 w-full max-w-2xl">
                            {SUGGESTIONS.map((s, i) => (
                                <button
                                    key={i}
                                    data-testid={`copilot-suggest-${i}`}
                                    onClick={() => send(s)}
                                    className="text-left text-sm bg-ink-800 border border-white/5 rounded-md px-4 py-3 hover:border-amber/40 hover:bg-white/[0.04] transition"
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    messages.map((m) => (
                        <div
                            key={m.id}
                            data-testid={`copilot-msg-${m.role}`}
                            className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                            <div
                                className={`max-w-[80%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                                    m.role === "user"
                                        ? "bg-amber text-black"
                                        : "bg-ink-800 border border-white/10 text-white/90"
                                }`}
                            >
                                {m.content}
                            </div>
                        </div>
                    ))
                )}
                {busy && (
                    <div className="flex justify-start">
                        <div className="bg-ink-800 border border-white/10 rounded-lg px-4 py-3 text-sm text-white/60 inline-flex items-center gap-2">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking…
                        </div>
                    </div>
                )}
            </div>

            <form
                className="mt-4 flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    send();
                }}
            >
                <input
                    data-testid="copilot-input"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask your career copilot…"
                    disabled={busy}
                    className="flex-1 bg-ink-900 border border-white/10 rounded-md px-4 py-3 text-sm focus:border-amber focus:outline-none"
                />
                <button
                    data-testid="copilot-send-btn"
                    type="submit"
                    disabled={busy || !input.trim()}
                    className="bg-amber text-black hover:bg-amber-dark disabled:opacity-50 px-4 rounded-md inline-flex items-center gap-1.5 text-sm font-medium"
                >
                    <Send className="h-4 w-4" /> Send
                </button>
            </form>
        </div>
    );
}
