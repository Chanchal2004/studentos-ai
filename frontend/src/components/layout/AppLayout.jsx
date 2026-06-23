import React from "react";
import { Outlet, Navigate } from "react-router-dom";
import Sidebar from "@/components/layout/Sidebar";
import { useAuth } from "@/contexts/AuthContext";

export default function AppLayout() {
    const { user, loading } = useAuth();
    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-ink-950 text-white/60 text-sm">
                Loading…
            </div>
        );
    }
    if (!user) return <Navigate to="/login" replace />;

    return (
        <div className="min-h-screen flex bg-ink-950 text-white">
            <Sidebar />
            <main className="flex-1 min-w-0 overflow-x-hidden">
                <div className="max-w-[1400px] mx-auto px-6 md:px-10 py-8 md:py-10">
                    <Outlet />
                </div>
            </main>
        </div>
    );
}
