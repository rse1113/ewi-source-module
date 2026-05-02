import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { ArrowUpRight } from "lucide-react";

export default function GuidesPage() {
    const [guides, setGuides] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        api.get("/guides")
            .then((r) => setGuides(r.data))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16" data-testid="guides-page">
            <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                The EWI canon
            </p>
            <h1 className="font-serif-display text-5xl md:text-6xl mt-4 text-[#e8e6e1]">
                Executive wardrobe guides.
            </h1>
            <p className="mt-5 max-w-2xl text-[#8a8577] leading-relaxed">
                A curated set of foundational pieces. Open any guide to view EWI Source
                retailer recommendations calibrated to that item.
            </p>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
                {loading && (
                    <p className="text-sm text-[#8a8577]" data-testid="guides-loading">
                        Loading…
                    </p>
                )}
                {guides.map((g) => (
                    <Link
                        key={g.id}
                        to={`/guides/${g.id}`}
                        data-testid={`guide-card-${g.id}`}
                        className="ewi-card p-8 flex flex-col gap-4 group"
                    >
                        <div className="flex items-start justify-between">
                            <span className="text-[10px] tracking-[0.3em] uppercase text-[#8a8577]">
                                {g.category}
                            </span>
                            <ArrowUpRight
                                size={16}
                                className="text-[#6f6a5c] group-hover:text-[#c8a96a] transition-colors"
                            />
                        </div>
                        <div>
                            <h2 className="font-serif-display text-3xl text-[#e8e6e1] leading-tight">
                                {g.title}
                            </h2>
                            <p className="mt-2 text-sm text-[#8a8577]">{g.subtitle}</p>
                        </div>
                        <div className="mt-auto pt-4 border-t border-[#1a1a1c] flex items-center justify-between text-[11px] tracking-[0.2em] uppercase text-[#6f6a5c]">
                            <span>{g.fit_target} · {g.style_target}</span>
                            <span>${g.price_min}–${g.price_max}</span>
                        </div>
                    </Link>
                ))}
            </div>
        </div>
    );
}
