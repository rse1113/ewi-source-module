import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { toast } from "sonner";

const TIERS = [
    {
        id: "free",
        name: "Free",
        price: "$0",
        cadence: "",
        accent: false,
        features: [
            "Top 2 retailer recommendations",
            "Basic scoring visibility",
            "Limited searches",
        ],
        cta: "current",
    },
    {
        id: "source",
        name: "EWI Source",
        price: "$19",
        cadence: "/ month",
        accent: true,
        package_id: "source",
        features: [
            "Top 5 retailer recommendations",
            "Full confidence scoring",
            "Advanced filtering",
            "Unlimited searches",
            "Saved sourcing library",
        ],
    },
    {
        id: "pro",
        name: "EWI Source Pro",
        price: "$39",
        cadence: "/ month",
        accent: false,
        package_id: "pro",
        features: [
            "Priority recommendation weighting",
            "Personalized fit refinement",
            "Body-type optimization",
            "Enhanced scoring precision",
            "Early feature access",
        ],
    },
    {
        id: "enterprise",
        name: "EWI Enterprise",
        price: "Custom",
        cadence: "",
        accent: false,
        features: [
            "Company-wide sourcing standards",
            "Multi-user access",
            "White-glove onboarding",
            "Dedicated account coverage",
        ],
        cta_email: "inquiries@execwardrobeintel.com",
    },
];

export default function PricingPage() {
    const { user, tier } = useAuth();
    const navigate = useNavigate();
    const [pendingTier, setPendingTier] = useState(null);

    const handleSubscribe = async (packageId) => {
        if (!user) {
            navigate("/login");
            return;
        }
        try {
            setPendingTier(packageId);
            const { data } = await api.post("/payments/checkout", {
                package_id: packageId,
                origin_url: window.location.origin,
            });
            if (data?.url) {
                window.location.href = data.url;
            } else {
                toast.error("Unable to start checkout.");
                setPendingTier(null);
            }
        } catch (e) {
            toast.error("Checkout failed. Please try again.");
            setPendingTier(null);
        }
    };

    return (
        <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16" data-testid="pricing-page">
            <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                Access
            </p>
            <h1 className="font-serif-display text-5xl md:text-6xl mt-4 text-[#e8e6e1]">
                A controlled ladder.
            </h1>
            <p className="mt-5 max-w-2xl text-[#8a8577] leading-relaxed">
                Select the tier that matches the precision you require. EWI Source
                remains an intelligence product — pricing reflects depth of guidance,
                not retail markup.
            </p>

            <div className="mt-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {TIERS.map((t) => {
                    const isCurrent =
                        (t.id === "free" && tier === "free") ||
                        (t.id === "source" && tier === "source") ||
                        (t.id === "pro" && tier === "pro");
                    const isPending = pendingTier === t.package_id;
                    return (
                        <div
                            key={t.id}
                            data-testid={`pricing-tier-${t.id}`}
                            className={`ewi-card p-7 flex flex-col gap-6 ${
                                t.accent ? "border-[#c8a96a]" : ""
                            }`}
                        >
                            <div>
                                <div className="flex items-baseline justify-between">
                                    <p className="text-[10px] tracking-[0.3em] uppercase text-[#8a8577]">
                                        {t.name}
                                    </p>
                                    {isCurrent && (
                                        <span
                                            className="text-[9px] tracking-[0.2em] uppercase text-[#c8a96a]"
                                            data-testid={`current-tier-${t.id}`}
                                        >
                                            Current
                                        </span>
                                    )}
                                </div>
                                <p className="mt-4 font-serif-display text-4xl text-[#e8e6e1] leading-none">
                                    {t.price}
                                    <span className="text-sm text-[#6f6a5c] font-sans ml-1">
                                        {t.cadence}
                                    </span>
                                </p>
                            </div>
                            <div className="ewi-rule" />
                            <ul className="flex flex-col gap-3 text-sm text-[#b5b0a1]">
                                {t.features.map((f) => (
                                    <li key={f} className="flex items-start gap-2">
                                        <Check
                                            size={14}
                                            className={`mt-0.5 flex-shrink-0 ${
                                                t.accent ? "text-[#c8a96a]" : "text-[#6f6a5c]"
                                            }`}
                                        />
                                        <span>{f}</span>
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-auto">
                                {t.cta_email ? (
                                    <a
                                        href={`mailto:${t.cta_email}`}
                                        data-testid={`pricing-cta-${t.id}`}
                                        className="inline-block text-[11px] tracking-[0.22em] uppercase text-[#c8a96a] ewi-link"
                                    >
                                        {t.cta_email}
                                    </a>
                                ) : t.package_id ? (
                                    <button
                                        onClick={() => handleSubscribe(t.package_id)}
                                        disabled={isCurrent || isPending}
                                        data-testid={`pricing-cta-${t.id}`}
                                        className={`w-full inline-flex items-center justify-center gap-2 text-[11px] tracking-[0.22em] uppercase py-3 rounded-sm border transition-colors ${
                                            isCurrent
                                                ? "border-[#26251f] text-[#6f6a5c] cursor-default"
                                                : t.accent
                                                ? "bg-[#c8a96a] text-[#0a0a0b] border-[#c8a96a] hover:bg-[#d4b879]"
                                                : "border-[#c8a96a] text-[#c8a96a] hover:bg-[#c8a96a] hover:text-[#0a0a0b]"
                                        }`}
                                    >
                                        {isPending && <Loader2 size={12} className="animate-spin" />}
                                        {isCurrent
                                            ? "Current tier"
                                            : isPending
                                            ? "Redirecting…"
                                            : user
                                            ? `Subscribe · $${t.package_id === "source" ? "19" : "39"}/mo`
                                            : "Sign in to subscribe"}
                                    </button>
                                ) : (
                                    <button
                                        disabled
                                        data-testid={`pricing-cta-${t.id}`}
                                        className="w-full text-[11px] tracking-[0.22em] uppercase py-3 rounded-sm border border-[#26251f] text-[#6f6a5c]"
                                    >
                                        {isCurrent ? "Current access" : "Free tier"}
                                    </button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            <p className="mt-16 text-xs tracking-wide text-[#6f6a5c] max-w-2xl">
                EWI provides sourcing intelligence — not retail transactions. All
                recommendations are independent and unaffiliated with retailer compensation.
            </p>
        </div>
    );
}
