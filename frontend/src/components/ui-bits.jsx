import React from "react";

export function StatTile({ label, value, hint, testid }) {
    return (
        <div
            data-testid={testid}
            className="bg-ink-900 border border-white/5 rounded-lg p-6 beam-border"
        >
            <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
                {label}
            </div>
            <div className="mt-3 font-display text-3xl font-medium tracking-tight">{value}</div>
            {hint && <div className="text-xs text-white/40 mt-2">{hint}</div>}
        </div>
    );
}

export function Pill({ children, tone = "neutral", className = "" }) {
    const tones = {
        neutral: "bg-white/5 border-white/10 text-white/70",
        amber: "bg-amber/10 border-amber/30 text-amber",
        green: "bg-emerald-500/10 border-emerald-500/30 text-emerald-400",
        red: "bg-rose-500/10 border-rose-500/30 text-rose-400",
        blue: "bg-sky-500/10 border-sky-500/30 text-sky-400",
    };
    return (
        <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-mono ${tones[tone]} ${className}`}
        >
            {children}
        </span>
    );
}

export function Section({ title, subtitle, action, children, className = "" }) {
    return (
        <section className={`fade-up ${className}`}>
            <div className="flex items-end justify-between mb-4">
                <div>
                    <h2 className="font-display text-xl sm:text-2xl font-medium tracking-tight">
                        {title}
                    </h2>
                    {subtitle && (
                        <p className="text-sm text-white/50 mt-1">{subtitle}</p>
                    )}
                </div>
                {action}
            </div>
            {children}
        </section>
    );
}

export function Empty({ title, hint, action, testid }) {
    return (
        <div
            data-testid={testid}
            className="bg-ink-900 border border-white/5 border-dashed rounded-lg p-12 text-center"
        >
            <div className="font-display text-lg font-medium">{title}</div>
            {hint && <div className="text-sm text-white/50 mt-2">{hint}</div>}
            {action && <div className="mt-5">{action}</div>}
        </div>
    );
}
