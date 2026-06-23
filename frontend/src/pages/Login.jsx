import React, { useState } from "react";
import { Link, useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { formatApiError } from "@/lib/api";
import { Sparkles, Loader2 } from "lucide-react";

export default function Login() {
    const { login, user, loading } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [err, setErr] = useState("");
    const [busy, setBusy] = useState(false);

    if (!loading && user) return <Navigate to="/app" replace />;

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr("");
        try {
            await login(email, password);
            navigate("/app");
        } catch (e) {
            setErr(formatApiError(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-h-screen bg-ink-950 text-white grain-overlay flex items-center justify-center px-6">
            <div className="w-full max-w-sm fade-up">
                <Link to="/" className="flex items-center gap-2 mb-10">
                    <div className="h-8 w-8 rounded-md bg-amber flex items-center justify-center">
                        <Sparkles className="h-4 w-4 text-black" strokeWidth={2.5} />
                    </div>
                    <span className="font-display text-base font-medium">StudentOS<span className="text-amber">.AI</span></span>
                </Link>
                <h1 className="font-display text-3xl font-medium tracking-tight">Welcome back</h1>
                <p className="text-sm text-white/50 mt-2">Log in to your career command center.</p>

                <form onSubmit={submit} className="mt-8 space-y-4">
                    <div>
                        <label className="block text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 mb-2">
                            Email
                        </label>
                        <input
                            data-testid="login-email-input"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="w-full bg-ink-900 border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-amber focus:outline-none"
                            placeholder="you@university.edu"
                        />
                    </div>
                    <div>
                        <label className="block text-[11px] font-mono uppercase tracking-[0.2em] text-white/40 mb-2">
                            Password
                        </label>
                        <input
                            data-testid="login-password-input"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="w-full bg-ink-900 border border-white/10 rounded-md px-3 py-2.5 text-sm focus:border-amber focus:outline-none"
                            placeholder="••••••••"
                        />
                    </div>
                    {err && (
                        <div
                            data-testid="login-error"
                            className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-md px-3 py-2"
                        >
                            {err}
                        </div>
                    )}
                    <button
                        data-testid="login-submit-btn"
                        type="submit"
                        disabled={busy}
                        className="w-full bg-amber text-black hover:bg-amber-dark disabled:opacity-60 px-4 py-2.5 rounded-md font-medium text-sm inline-flex items-center justify-center gap-2"
                    >
                        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                        Log in
                    </button>
                </form>

                <div className="text-sm text-white/50 mt-6 text-center">
                    No account?{" "}
                    <Link to="/register" data-testid="login-to-register-link" className="text-amber hover:underline">
                        Create one
                    </Link>
                </div>
            </div>
        </div>
    );
}
