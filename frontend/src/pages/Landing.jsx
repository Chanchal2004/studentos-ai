import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles, Target, GitBranch, MessageSquare, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function Landing() {
    const navigate = useNavigate();
    const { user } = useAuth();

    const handleStart = () => {
        if (user) navigate("/app");
        else navigate("/register");
    };

    return (
        <div className="min-h-screen bg-ink-950 text-white grain-overlay overflow-hidden">
            {/* Top bar */}
            <header className="px-6 md:px-10 py-5 flex items-center justify-between border-b border-white/5">
                <div className="flex items-center gap-2">
                    <div className="h-8 w-8 rounded-md bg-amber flex items-center justify-center">
                        <Sparkles className="h-4 w-4 text-black" strokeWidth={2.5} />
                    </div>
                    <div className="font-display text-base font-medium tracking-tight">
                        StudentOS<span className="text-amber">.AI</span>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Link
                        data-testid="landing-login-link"
                        to="/login"
                        className="text-sm text-white/70 hover:text-white px-4 py-2"
                    >
                        Log in
                    </Link>
                    <Link
                        data-testid="landing-cta-register"
                        to="/register"
                        className="text-sm bg-amber text-black hover:bg-amber-dark px-4 py-2 rounded-md font-medium"
                    >
                        Get started
                    </Link>
                </div>
            </header>

            {/* Hero */}
            <section className="relative px-6 md:px-10 py-20 md:py-32 max-w-6xl mx-auto">
                <div className="text-[10px] font-mono uppercase tracking-[0.3em] text-amber mb-6">
                    The Operating System for Your Career
                </div>
                <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl font-medium tracking-tighter leading-[1.05] max-w-4xl">
                    Stop applying everywhere.
                    <br />
                    Start applying{" "}
                    <span className="text-amber">smart.</span>
                </h1>
                <p className="text-base sm:text-lg text-white/60 mt-8 max-w-2xl leading-relaxed">
                    StudentOS is an AI career agent that reads your resume, finds opportunities that
                    actually fit, scores your match, and tells you whether to apply, improve, or skip.
                </p>
                <div className="mt-10 flex flex-wrap items-center gap-3">
                    <button
                        data-testid="hero-start-btn"
                        onClick={handleStart}
                        className="inline-flex items-center gap-2 bg-amber text-black hover:bg-amber-dark px-5 py-3 rounded-md font-medium"
                    >
                        Upload your resume <ArrowRight className="h-4 w-4" />
                    </button>
                    <Link
                        data-testid="hero-login-btn"
                        to="/login"
                        className="px-5 py-3 rounded-md border border-white/10 text-white/80 hover:bg-white/[0.04]"
                    >
                        I already have an account
                    </Link>
                </div>
                <div className="mt-12 flex flex-wrap gap-6 text-sm text-white/40">
                    <div className="inline-flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-amber" /> Resume → Career Profile in 30s
                    </div>
                    <div className="inline-flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-amber" /> AI Match Score per opportunity
                    </div>
                    <div className="inline-flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-amber" /> Kanban application tracker
                    </div>
                </div>
            </section>

            {/* Feature grid */}
            <section className="px-6 md:px-10 max-w-6xl mx-auto pb-24">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                        {
                            icon: Target,
                            title: "Eligibility Engine",
                            body: "Auto-compares your batch, CGPA, and skills against every opportunity.",
                        },
                        {
                            icon: GitBranch,
                            title: "Decision Agent",
                            body: "Not just an Apply button — get Apply, Improve, or Skip with reasoning.",
                        },
                        {
                            icon: MessageSquare,
                            title: "Career Copilot",
                            body: "Ask anything. The copilot answers using your real profile context.",
                        },
                    ].map(({ icon: Icon, title, body }) => (
                        <div
                            key={title}
                            className="bg-ink-900 border border-white/5 rounded-lg p-6 beam-border"
                        >
                            <Icon className="h-5 w-5 text-amber mb-4" strokeWidth={1.5} />
                            <div className="font-display text-lg font-medium mb-2">{title}</div>
                            <div className="text-sm text-white/50 leading-relaxed">{body}</div>
                        </div>
                    ))}
                </div>
            </section>

            <footer className="border-t border-white/5 py-6 text-center text-xs text-white/30 font-mono">
                StudentOS.AI — Built with intent.
            </footer>
        </div>
    );
}
