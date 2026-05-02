import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useCheckout } from "@/lib/useCheckout";
import { ArrowUpRight, Loader2 } from "lucide-react";

function formatDate(iso) {
    if (!iso) return "—";
    try {
        return new Date(iso).toLocaleDateString(undefined, {
            year: "numeric", month: "long", day: "numeric",
        });
    } catch {
        return iso;
    }
}

export default function AccountPage() {
    const { user, loading, refresh, logout } = useAuth();
    const [sub, setSub] = useState(null);
    const [loadingSub, setLoadingSub] = useState(true);
    const [cancelling, setCancelling] = useState(false);
    const [reactivating, setReactivating] = useState(false);
    const { start, pendingId } = useCheckout();

    useEffect(() => {
        if (loading) return;
        if (!user) return;
        (async () => {
            try {
                const { data } = await api.get("/subscription");
                setSub(data);
            } finally {
                setLoadingSub(false);
            }
        })();
    }, [loading, user]);

    if (loading) return null;
    if (!user) return <Navigate to="/login" replace />;

    const tier = sub?.tier || "free";
    const tierLabel = tier === "pro" ? "EWI Source Pro" : tier === "source" ? "EWI Source" : "Free";
    const isPaid = tier === "source" || tier === "pro";

    const handleCancel = async () => {
        try {
            setCancelling(true);
            await api.post("/subscription/cancel");
            toast.success("Subscription cancelled. Access preserved until period end.");
            const { data } = await api.get("/subscription");
            setSub(data);
            await refresh();
        } catch {
            toast.error("Cancel failed. Please try again.");
        } finally {
            setCancelling(false);
        }
    };

    const handleReactivate = async () => {
        try {
            setReactivating(true);
            await api.post("/subscription/reactivate");
            toast.success("Auto-renew restored.");
            const { data } = await api.get("/subscription");
            setSub(data);
        } catch {
            toast.error("Unable to restore.");
        } finally {
            setReactivating(false);
        }
    };

    return (
        <div className="mx-auto max-w-4xl px-6 lg:px-10 py-16" data-testid="account-page">
            <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                Account
            </p>
            <h1 className="font-serif-display text-5xl md:text-6xl mt-4 text-[#e8e6e1]">
                Your desk.
            </h1>

            {/* Profile card */}
            <section className="mt-12 ewi-card p-8" data-testid="account-profile-card">
                <div className="flex items-start gap-6">
                    {user.picture ? (
                        <img
                            src={user.picture}
                            alt=""
                            className="w-16 h-16 rounded-full border border-[#26251f] object-cover"
                        />
                    ) : (
                        <div className="w-16 h-16 rounded-full bg-[#1a1a1c] border border-[#26251f] flex items-center justify-center text-[#c8a96a] font-serif-display text-2xl">
                            {(user.name || user.email || "?").charAt(0).toUpperCase()}
                        </div>
                    )}
                    <div className="flex-1">
                        <p className="font-serif-display text-2xl text-[#e8e6e1]">
                            {user.name || user.email.split("@")[0]}
                        </p>
                        <p className="text-sm text-[#8a8577] mt-1" data-testid="account-email">
                            {user.email}
                        </p>
                        <p className="text-[11px] tracking-[0.2em] uppercase text-[#6f6a5c] mt-3">
                            Member since {formatDate(user.created_at)}
                        </p>
                    </div>
                    <button
                        onClick={logout}
                        data-testid="account-signout-btn"
                        className="text-xs tracking-[0.2em] uppercase text-[#8a8577] hover:text-[#c8a96a] ewi-link"
                    >
                        Sign out
                    </button>
                </div>
            </section>

            {/* Subscription card */}
            <section
                className="mt-8 ewi-card p-8"
                data-testid="account-subscription-card"
            >
                <div className="flex items-baseline justify-between gap-4 flex-wrap">
                    <div>
                        <p className="text-[11px] tracking-[0.3em] uppercase text-[#8a8577]">
                            Subscription
                        </p>
                        <p
                            className="font-serif-display text-3xl text-[#e8e6e1] mt-2"
                            data-testid="account-tier-label"
                        >
                            {tierLabel}
                        </p>
                        {isPaid && sub?.current_period_end && (
                            <p className="mt-2 text-sm text-[#8a8577]">
                                {sub.cancel_at_period_end
                                    ? `Access until ${formatDate(sub.current_period_end)}. Will not renew.`
                                    : `Renews ${formatDate(sub.current_period_end)}`}
                            </p>
                        )}
                        {!isPaid && sub?.subscription_expired_at && (
                            <p className="mt-2 text-xs text-[#6f6a5c]">
                                Previous subscription ended {formatDate(sub.subscription_expired_at)}.
                            </p>
                        )}
                    </div>

                    <div className="flex items-center gap-3">
                        {loadingSub && (
                            <p className="text-sm text-[#8a8577]" data-testid="account-sub-loading">
                                Loading…
                            </p>
                        )}

                        {!loadingSub && tier === "free" && (
                            <>
                                <button
                                    onClick={() => start("source")}
                                    disabled={pendingId !== null}
                                    data-testid="account-upgrade-source-btn"
                                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c8a96a] hover:bg-[#d4b879] text-[#0a0a0b] text-[11px] tracking-[0.22em] uppercase rounded-sm transition-colors disabled:opacity-60"
                                >
                                    {pendingId === "source" && <Loader2 size={12} className="animate-spin" />}
                                    Upgrade · $19
                                </button>
                                <button
                                    onClick={() => start("pro")}
                                    disabled={pendingId !== null}
                                    data-testid="account-upgrade-pro-btn"
                                    className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#c8a96a] text-[#c8a96a] hover:bg-[#c8a96a] hover:text-[#0a0a0b] text-[11px] tracking-[0.22em] uppercase rounded-sm transition-colors disabled:opacity-60"
                                >
                                    {pendingId === "pro" && <Loader2 size={12} className="animate-spin" />}
                                    Pro · $39
                                </button>
                            </>
                        )}

                        {!loadingSub && isPaid && !sub?.cancel_at_period_end && (
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <button
                                        data-testid="account-cancel-btn"
                                        className="text-[11px] tracking-[0.22em] uppercase text-[#8a8577] hover:text-[#c96a6a] ewi-link"
                                    >
                                        Cancel subscription
                                    </button>
                                </AlertDialogTrigger>
                                <AlertDialogContent
                                    className="bg-[#0c0c0e] border-[#1d1d20] text-[#e8e6e1]"
                                    data-testid="cancel-confirm-dialog"
                                >
                                    <AlertDialogHeader>
                                        <AlertDialogTitle className="font-serif-display text-2xl text-[#e8e6e1]">
                                            Cancel your subscription?
                                        </AlertDialogTitle>
                                        <AlertDialogDescription className="text-[#8a8577] leading-relaxed">
                                            Your {tierLabel} access remains active until{" "}
                                            <span className="text-[#c8a96a]">
                                                {formatDate(sub?.current_period_end)}
                                            </span>
                                            . After that, you'll return to the Free tier (top 2 retailer
                                            recommendations, ranks 3–5 locked). You can reactivate any time before then.
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel
                                            className="bg-transparent border-[#26251f] text-[#b5b0a1] hover:bg-[#1a1a1c] hover:text-[#e8e6e1]"
                                            data-testid="cancel-dialog-keep"
                                        >
                                            Keep subscription
                                        </AlertDialogCancel>
                                        <AlertDialogAction
                                            onClick={handleCancel}
                                            disabled={cancelling}
                                            data-testid="cancel-dialog-confirm"
                                            className="bg-[#c96a6a] hover:bg-[#d47878] text-[#0a0a0b]"
                                        >
                                            {cancelling ? "Cancelling…" : "Cancel at period end"}
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                        )}

                        {!loadingSub && isPaid && sub?.cancel_at_period_end && (
                            <button
                                onClick={handleReactivate}
                                disabled={reactivating}
                                data-testid="account-reactivate-btn"
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c8a96a] hover:bg-[#d4b879] text-[#0a0a0b] text-[11px] tracking-[0.22em] uppercase rounded-sm transition-colors disabled:opacity-60"
                            >
                                {reactivating ? "Restoring…" : "Restore auto-renew"}
                            </button>
                        )}
                    </div>
                </div>

                <div className="mt-6 pt-6 border-t border-[#1a1a1c] flex items-center gap-4 flex-wrap text-xs">
                    <Link
                        to="/pricing"
                        data-testid="account-view-pricing-link"
                        className="inline-flex items-center gap-1.5 text-[#8a8577] hover:text-[#c8a96a] ewi-link tracking-[0.18em] uppercase"
                    >
                        View all tiers <ArrowUpRight size={12} />
                    </Link>
                    <span className="text-[#6f6a5c]">·</span>
                    <Link
                        to="/saved"
                        data-testid="account-view-library-link"
                        className="inline-flex items-center gap-1.5 text-[#8a8577] hover:text-[#c8a96a] ewi-link tracking-[0.18em] uppercase"
                    >
                        Your library <ArrowUpRight size={12} />
                    </Link>
                </div>
            </section>
        </div>
    );
}
