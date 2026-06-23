import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import AppLayout from "@/components/layout/AppLayout";
import Landing from "@/pages/Landing";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import Dashboard from "@/pages/Dashboard";
import Opportunities from "@/pages/Opportunities";
import OpportunityDetail from "@/pages/OpportunityDetail";
import Profile from "@/pages/Profile";
import JDAnalyzer from "@/pages/JDAnalyzer";
import Tracker from "@/pages/Tracker";
import Copilot from "@/pages/Copilot";
import "@/App.css";

function App() {
    return (
        <AuthProvider>
            <BrowserRouter>
                <Toaster theme="dark" position="bottom-right" richColors />
                <Routes>
                    <Route path="/" element={<Landing />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/app" element={<AppLayout />}>
                        <Route index element={<Dashboard />} />
                        <Route path="opportunities" element={<Opportunities />} />
                        <Route path="opportunities/:id" element={<OpportunityDetail />} />
                        <Route path="profile" element={<Profile />} />
                        <Route path="jd-analyzer" element={<JDAnalyzer />} />
                        <Route path="tracker" element={<Tracker />} />
                        <Route path="copilot" element={<Copilot />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </AuthProvider>
    );
}

export default App;
