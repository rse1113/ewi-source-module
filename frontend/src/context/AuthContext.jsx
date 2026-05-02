import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api, getUserId, clearAnonymousUser } from "@/lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    const checkAuth = useCallback(async () => {
        try {
            const { data } = await api.get("/auth/me");
            setUser(data);
        } catch {
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // CRITICAL: If returning from Emergent OAuth callback, skip /auth/me —
        // AuthCallback will exchange the session_id and establish the session first.
        if (window.location.hash?.includes("session_id=")) {
            setLoading(false);
            return;
        }
        checkAuth();
    }, [checkAuth]);

    const exchangeSession = async (sessionId) => {
        const anon = getUserId();
        const { data } = await api.post("/auth/session", {
            session_id: sessionId,
            anonymous_user_id: anon,
        });
        setUser(data.user);
        // Clear anonymous id so future actions use the authenticated account
        clearAnonymousUser();
        return data;
    };

    const logout = async () => {
        try {
            await api.post("/auth/logout");
        } catch {
            // ignore
        }
        setUser(null);
    };

    // Tier helpers
    const tier = user?.subscription_tier || "free";
    const isPaid = tier === "source" || tier === "pro";

    const value = {
        user,
        loading,
        tier,
        isPaid,
        checkAuth,
        exchangeSession,
        logout,
        refresh: checkAuth,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
    return ctx;
}
