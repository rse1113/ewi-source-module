import { useEffect, useState, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

export default function PaymentSuccess() {
    const [params] = useSearchParams();
    const sessionId = params.get("session_id");
    const { refresh } = useAuth();
    const [state, setState] = useState({ phase: "checking", tier: null });
    const attemptsRef = useRef(0);

    useEffect(() => {
        if (!sessionId) {
            setState({ phase: "error" });
            return;
        }
        let cancelled = false;

        const poll = async () => {
            attemptsRef.current += 1;
            try {
                const { data } = await api.get(`/payments/status/${sessionId}`);
                if (cancelled) return;
                if (data.payment_status === "paid" && data.applied) {
                    await refresh();
                    setState({ phase: "success", tier: data.tier });
                    return;
                }
                if (data.status === "expired") {
                    setState({ phase: "expired" });
                    return;
                }
                if (attemptsRef.current >= 6) {
                    setState({ phase: "timeout" });
                    return;
                }
                setTimeout(poll, 2000);
            } catch {
                setState({ phase: "error" });
            }
        };
        poll();

        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [sessionId]);

    return (
        <div
            className="mx-auto max-w-xl px-6 lg:px-10 py-24 text-center"
            data-testid="payment-success-page"
        >
            {state.phase === "checking" && (
                <div className="flex flex-col items-center gap-6" data-testid="payment-checking">
                    <Loader2 className="animate-spin text-[#c8a96a]" size={32} />
                    <h1 className="font-serif-display text-4xl text-[#e8e6e1]">
                        Confirming your subscription…
                    </h1>
                    <p className="text-sm text-[#8a8577]">This takes a few seconds.</p>
                </div>
            )}

            {state.phase === "success" && (
                <div className="flex flex-col items-center gap-6" data-testid="payment-success-confirmed">
                    <CheckCircle2 className="text-[#c8a96a]" size={40} />
                    <h1 className="font-serif-display text-5xl text-[#e8e6e1]">
                        Access granted.
                    </h1>
                    <p className="text-[#8a8577] max-w-md leading-relaxed">
                        Your EWI {state.tier === "pro" ? "Source Pro" : "Source"} access is active.
                        Full five-retailer recommendations with confidence scoring are now unlocked.
                    </p>
                    <Link
                        to="/source"
                        data-testid="return-to-source-btn"
                        className="mt-4 inline-flex items-center gap-2 px-8 py-3.5 bg-[#c8a96a] hover:bg-[#d4b879] text-[#0a0a0b] text-xs tracking-[0.22em] uppercase rounded-sm transition-colors"
                    >
                        Return to source desk
                    </Link>
                </div>
            )}

            {(state.phase === "error" || state.phase === "expired" || state.phase === "timeout") && (
                <div className="flex flex-col items-center gap-6" data-testid="payment-error">
                    <XCircle className="text-[#c96a6a]" size={36} />
                    <h1 className="font-serif-display text-4xl text-[#e8e6e1]">
                        Something went wrong.
                    </h1>
                    <p className="text-[#8a8577] max-w-md leading-relaxed">
                        {state.phase === "expired"
                            ? "This checkout session expired."
                            : state.phase === "timeout"
                            ? "We couldn't confirm the payment in time. If you were charged, it will still apply — refresh in a moment."
                            : "Unable to verify the payment."}
                    </p>
                    <Link
                        to="/pricing"
                        data-testid="return-to-pricing-btn"
                        className="inline-block text-xs tracking-[0.22em] uppercase text-[#c8a96a] ewi-link"
                    >
                        ← Back to pricing
                    </Link>
                </div>
            )}
        </div>
    );
}
