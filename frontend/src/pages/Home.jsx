import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";

export default function Home() {
    return (
        <div data-testid="home-page">
            {/* Hero */}
            <section className="relative overflow-hidden ewi-grain">
                <div className="mx-auto max-w-7xl px-6 lg:px-10 pt-24 pb-32 md:pt-36 md:pb-44">
                    <p
                        className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]"
                        data-testid="home-eyebrow"
                    >
                        EWI / Source module
                    </p>

                    <h1
                        className="font-serif-display text-5xl md:text-7xl lg:text-[7.5rem] leading-[0.95] mt-8 text-[#e8e6e1]"
                        data-testid="home-headline"
                    >
                        What to wear.<br />
                        <span className="text-[#8a8577] italic">
                            Exactly where to acquire it.
                        </span>
                    </h1>

                    <p
                        className="mt-10 max-w-xl text-[15px] md:text-base leading-relaxed text-[#b5b0a1]"
                        data-testid="home-subtitle"
                    >
                        EWI Source is a private sourcing desk — not a marketplace. It translates
                        our wardrobe intelligence into precise retailer guidance, scored on
                        price, fit, style, category strength and construction consistency.
                    </p>

                    <div className="mt-14 flex flex-wrap items-center gap-6">
                        <Link
                            to="/source"
                            data-testid="cta-open-source"
                            className="inline-flex items-center gap-3 px-8 py-4 bg-[#e8e6e1] text-[#0a0a0b] text-xs tracking-[0.22em] uppercase rounded-sm hover:bg-[#c8a96a] transition-colors"
                        >
                            Open source desk <ArrowUpRight size={14} />
                        </Link>
                        <Link
                            to="/guides"
                            data-testid="cta-browse-guides"
                            className="text-xs tracking-[0.22em] uppercase text-[#b5b0a1] hover:text-[#c8a96a] ewi-link transition-colors"
                        >
                            Browse guides
                        </Link>
                    </div>

                    <div className="mt-24 grid grid-cols-1 md:grid-cols-3 gap-10 max-w-4xl">
                        <Stat value="10" label="Vetted retailers" />
                        <Stat value="5" label="Factor scoring model" />
                        <Stat value="100" label="Point confidence scale" />
                    </div>
                </div>

                <div
                    className="absolute right-0 top-0 h-full w-1/2 opacity-[0.04] pointer-events-none bg-gradient-to-l from-[#c8a96a] to-transparent"
                    aria-hidden
                />
            </section>

            {/* Positioning band */}
            <section className="border-y border-[#161618] bg-[#0c0c0e]">
                <div className="mx-auto max-w-5xl px-6 lg:px-10 py-20">
                    <blockquote
                        className="font-serif-display text-3xl md:text-4xl leading-snug text-[#e8e6e1]"
                        data-testid="home-positioning-quote"
                    >
                        “EWI provides sourcing intelligence — <span className="text-[#8a8577] italic">not retail transactions.</span>”
                    </blockquote>
                    <p className="mt-6 text-sm text-[#8a8577] tracking-wide">
                        A precision system for acquiring the correct wardrobe.
                    </p>
                </div>
            </section>

            {/* How it works */}
            <section className="mx-auto max-w-7xl px-6 lg:px-10 py-24">
                <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                    The method
                </p>
                <h2 className="font-serif-display text-4xl md:text-5xl mt-4 text-[#e8e6e1] max-w-2xl">
                    Five factors. One confidence score.
                </h2>

                <div className="mt-16 grid grid-cols-1 md:grid-cols-5 gap-6">
                    {[
                        { k: "25", label: "Price match", note: "Budget alignment" },
                        { k: "25", label: "Fit alignment", note: "Silhouette match" },
                        { k: "20", label: "Style compatibility", note: "Aesthetic fit" },
                        { k: "15", label: "Category strength", note: "Retailer specialty" },
                        { k: "15", label: "Consistency & quality", note: "Construction signal" },
                    ].map((f) => (
                        <div
                            key={f.label}
                            className="ewi-card p-6 flex flex-col gap-3"
                            data-testid={`factor-${f.label.replace(/\s+/g, "-").toLowerCase()}`}
                        >
                            <span className="font-serif-display text-3xl text-[#c8a96a]">
                                {f.k}
                            </span>
                            <div>
                                <p className="text-sm text-[#e8e6e1]">{f.label}</p>
                                <p className="text-xs text-[#6f6a5c] mt-1">{f.note}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </section>
        </div>
    );
}

function Stat({ value, label }) {
    return (
        <div>
            <div className="font-serif-display text-5xl text-[#c8a96a] leading-none">
                {value}
            </div>
            <div className="mt-3 text-[11px] tracking-[0.25em] uppercase text-[#8a8577]">
                {label}
            </div>
        </div>
    );
}
