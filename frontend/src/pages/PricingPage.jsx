import { Check } from "lucide-react";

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
    },
    {
        id: "source",
        name: "EWI Source",
        price: "$19",
        cadence: "/ month",
        accent: true,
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
        cta: "inquiries@execwardrobeintel.com",
    },
];

export default function PricingPage() {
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
                {TIERS.map((t) => (
                    <div
                        key={t.id}
                        data-testid={`pricing-tier-${t.id}`}
                        className={`ewi-card p-7 flex flex-col gap-6 ${
                            t.accent ? "border-[#c8a96a]" : ""
                        }`}
                    >
                        <div>
                            <p className="text-[10px] tracking-[0.3em] uppercase text-[#8a8577]">
                                {t.name}
                            </p>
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
                            {t.cta ? (
                                <a
                                    href={`mailto:${t.cta}`}
                                    data-testid={`pricing-cta-${t.id}`}
                                    className="inline-block text-[11px] tracking-[0.22em] uppercase text-[#c8a96a] ewi-link"
                                >
                                    {t.cta}
                                </a>
                            ) : (
                                <button
                                    disabled
                                    data-testid={`pricing-cta-${t.id}`}
                                    className={`w-full text-[11px] tracking-[0.22em] uppercase py-3 rounded-sm border transition-colors ${
                                        t.accent
                                            ? "bg-[#c8a96a] text-[#0a0a0b] border-[#c8a96a]"
                                            : "border-[#26251f] text-[#b5b0a1] hover:border-[#c8a96a] hover:text-[#c8a96a]"
                                    }`}
                                >
                                    {t.id === "free" ? "Current access" : "Coming soon"}
                                </button>
                            )}
                        </div>
                    </div>
                ))}
            </div>

            <p className="mt-16 text-xs tracking-wide text-[#6f6a5c] max-w-2xl">
                EWI provides sourcing intelligence — not retail transactions. All
                recommendations are independent and unaffiliated with retailer compensation.
            </p>
        </div>
    );
}
