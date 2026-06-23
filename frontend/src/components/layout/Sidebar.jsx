import React from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
    LayoutDashboard,
    Compass,
    Kanban,
    FileSearch,
    MessagesSquare,
    Sparkles,
    User,
    LogOut,
} from "lucide-react";

const navItems = [
    { to: "/app", label: "Dashboard", icon: LayoutDashboard, testid: "sidebar-nav-dashboard", end: true },
    { to: "/app/opportunities", label: "Opportunities", icon: Compass, testid: "sidebar-nav-opportunities" },
    { to: "/app/tracker", label: "Tracker", icon: Kanban, testid: "sidebar-nav-tracker" },
    { to: "/app/jd-analyzer", label: "JD Analyzer", icon: FileSearch, testid: "sidebar-nav-jd" },
    { to: "/app/copilot", label: "Copilot", icon: MessagesSquare, testid: "sidebar-nav-copilot" },
    { to: "/app/profile", label: "Profile", icon: User, testid: "sidebar-nav-profile" },
];

export default function Sidebar() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate("/login");
    };

    return (
        <aside
            data-testid="app-sidebar"
            className="hidden md:flex w-64 flex-col bg-ink-950 border-r border-white/5 px-5 py-6"
        >
            <div className="flex items-center gap-2 mb-10">
                <div className="h-8 w-8 rounded-md bg-amber flex items-center justify-center">
                    <Sparkles className="h-4 w-4 text-black" strokeWidth={2.5} />
                </div>
                <div>
                    <div className="font-display text-base font-medium tracking-tight">StudentOS</div>
                    <div className="text-[10px] font-mono uppercase tracking-[0.2em] text-white/40">
                        AI Career OS
                    </div>
                </div>
            </div>

            <nav className="flex-1 space-y-1">
                {navItems.map(({ to, label, icon: Icon, testid, end }) => (
                    <NavLink
                        key={to}
                        to={to}
                        end={end}
                        data-testid={testid}
                        className={({ isActive }) =>
                            `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                                isActive
                                    ? "bg-white/[0.06] text-white"
                                    : "text-white/60 hover:text-white hover:bg-white/[0.04]"
                            }`
                        }
                    >
                        <Icon className="h-4 w-4" strokeWidth={1.5} />
                        <span>{label}</span>
                    </NavLink>
                ))}
            </nav>

            <div className="border-t border-white/5 pt-4 mt-4">
                <div className="flex items-center gap-3 px-2 mb-3">
                    <div className="h-8 w-8 rounded-full bg-white/[0.08] flex items-center justify-center text-xs font-medium">
                        {(user?.name || "U").slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="text-sm truncate">{user?.name}</div>
                        <div className="text-xs text-white/40 truncate">{user?.email}</div>
                    </div>
                </div>
                <button
                    data-testid="sidebar-logout-btn"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm text-white/60 hover:text-white hover:bg-white/[0.04]"
                >
                    <LogOut className="h-4 w-4" strokeWidth={1.5} />
                    <span>Log out</span>
                </button>
            </div>
        </aside>
    );
}
