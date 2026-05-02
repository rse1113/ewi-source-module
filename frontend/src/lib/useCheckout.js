import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

/**
 * Shared hook for triggering a Stripe Checkout session and redirecting the
 * user to Stripe. Handles the unauthenticated case by sending them to /login
 * first. Returns a `start(packageId)` function and a `pendingId` string.
 */
export function useCheckout() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [pendingId, setPendingId] = useState(null);

    const start = useCallback(
        async (packageId) => {
            if (!user) {
                navigate("/login", { state: { returnTo: window.location.pathname } });
                return;
            }
            try {
                setPendingId(packageId);
                const { data } = await api.post("/payments/checkout", {
                    package_id: packageId,
                    origin_url: window.location.origin,
                });
                if (data?.url) {
                    window.location.href = data.url;
                } else {
                    toast.error("Unable to start checkout.");
                    setPendingId(null);
                }
            } catch {
                toast.error("Checkout failed. Please try again.");
                setPendingId(null);
            }
        },
        [user, navigate]
    );

    return { start, pendingId };
}
