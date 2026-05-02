import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

export default function AuthCallback() {
    const navigate = useNavigate();
    const { exchangeSession } = useAuth();
    // Ref prevents double-execution under React StrictMode (acceptable ONLY for one-shot exchange).
    const hasProcessed = useRef(false);

    useEffect(() => {
        if (hasProcessed.current) return;
        hasProcessed.current = true;

        const hash = window.location.hash || "";
        const match = hash.match(/session_id=([^&]+)/);
        const sessionId = match ? decodeURIComponent(match[1]) : null;

        if (!sessionId) {
            navigate("/login", { replace: true });
            return;
        }

        (async () => {
            try {
                const res = await exchangeSession(sessionId);
                const migrated = res?.migrated;
                if (migrated && (migrated.saved_sources || migrated.bookmarks)) {
                    toast.success(
                        `Signed in. Migrated ${migrated.saved_sources} saved sourcing + ${migrated.bookmarks} bookmarks.`
                    );
                } else {
                    toast.success("Signed in.");
                }
                // Clear the #session_id fragment
                window.history.replaceState(null, "", "/source");
                navigate("/source", { replace: true });
            } catch {
                toast.error("Authentication failed.");
                navigate("/login", { replace: true });
            }
        })();
    }, [exchangeSession, navigate]);

    return (
        <div
            className="min-h-[60vh] flex items-center justify-center"
            data-testid="auth-callback"
        >
            <p className="text-[#8a8577] tracking-wide text-sm">Signing you in…</p>
        </div>
    );
}
