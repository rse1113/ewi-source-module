import { useAuth } from "@/context/AuthContext";
import { Link, Navigate } from "react-router-dom";
import { LogIn } from "lucide-react";

export default function Login() {
    const { user, loading } = useAuth();

    if (loading) return null;
    if (user) return <Navigate to="/source" replace />;

    const handleLogin = () => {
        // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
        const redirectUrl = window.location.origin + "/auth/callback";
        window.location.href =
            `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    };

    return (
        <div
            className="mx-auto max-w-xl px-6 lg:px-10 py-24"
            data-testid="login-page"
        >
            <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                Sign in
            </p>
            <h1 className="font-serif-display text-5xl mt-4 text-[#e8e6e1] leading-[1.05]">
                Enter the sourcing desk.
            </h1>
            <p className="mt-5 text-[#8a8577] leading-relaxed">
                Sign in with Google to preserve your sourcing library across devices,
                track preferred retailers, and unlock tier-based recommendation depth.
            </p>

            <div className="mt-10 ewi-card p-8 flex flex-col gap-6">
                <button
                    onClick={handleLogin}
                    data-testid="google-login-btn"
                    className="inline-flex items-center justify-center gap-3 px-8 py-4 bg-[#e8e6e1] hover:bg-[#c8a96a] text-[#0a0a0b] text-xs tracking-[0.22em] uppercase rounded-sm transition-colors"
                >
                    <LogIn size={14} />
                    Continue with Google
                </button>

                <p className="text-[11px] tracking-wide text-[#6f6a5c] leading-relaxed">
                    Your anonymous sourcing history on this device will be migrated to
                    your account automatically on first sign-in.
                </p>
            </div>

            <Link
                to="/"
                data-testid="login-back-link"
                className="mt-10 inline-block text-xs tracking-[0.2em] uppercase text-[#8a8577] hover:text-[#c8a96a] ewi-link"
            >
                ← Return to overview
            </Link>
        </div>
    );
}
