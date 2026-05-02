import { Bookmark, BookmarkCheck, ExternalLink, Lock, Loader2 } from "lucide-react";
import ScoreBar from "./ScoreBar";
import { useCheckout } from "@/lib/useCheckout";

export default function RetailerCard({
    rank,
    rec,
    onBookmark,
    isBookmarked,
}) {
    const { retailer, score, rationale, locked, total_score } = rec;
    const { start, pendingId } = useCheckout();

    if (locked) {
        return (
            <article
                className="ewi-card relative p-6 md:p-8 flex flex-col gap-5 overflow-hidden"
                data-testid={`retailer-card-locked-${retailer.id}`}
            >
                <div
                    className="absolute inset-0 pointer-events-none opacity-60"
                    style={{
                        background:
                            "repeating-linear-gradient(135deg, rgba(200,169,106,0.02) 0px, rgba(200,169,106,0.02) 2px, transparent 2px, transparent 10px)",
                    }}
                />
                <div className="relative flex items-start justify-between gap-4">
                    <div className="flex items-baseline gap-4">
                        <span className="font-serif-display text-[#5a5548] text-2xl tabular-nums">
                            {String(rank).padStart(2, "0")}
                        </span>
                        <div>
                            <h3 className="font-serif-display text-2xl text-[#8a8577] leading-none select-none">
                                {retailer.name}
                            </h3>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                <TagPill muted>${retailer.price_min}–${retailer.price_max}</TagPill>
                                <TagPill muted>{retailer.fit_profile} fit</TagPill>
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                        <div className="flex items-center gap-2 text-[#6f6a5c]">
                            <Lock size={14} />
                            <span className="text-xs tabular-nums">{total_score}</span>
                        </div>
                    </div>
                </div>

                <div className="ewi-rule opacity-50" />

                <div className="relative blur-sm select-none pointer-events-none">
                    <p className="text-sm leading-relaxed text-[#6f6a5c]">
                        Full rationale and score breakdown available on EWI Source tier.
                        Five-factor scoring reveals price match, fit alignment, style
                        compatibility, category strength and construction consistency.
                    </p>
                </div>

                <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2">
                    <p className="text-[11px] tracking-[0.15em] uppercase text-[#8a8577]">
                        Unlock rank 03–05 and full scoring
                    </p>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={() => start("source")}
                            disabled={pendingId !== null}
                            data-testid={`inline-checkout-source-${retailer.id}`}
                            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#c8a96a] hover:bg-[#d4b879] disabled:opacity-60 text-[#0a0a0b] text-[11px] tracking-[0.22em] uppercase rounded-sm transition-colors"
                        >
                            {pendingId === "source" && <Loader2 size={12} className="animate-spin" />}
                            {pendingId === "source" ? "Redirecting…" : "Unlock · $19"}
                        </button>
                        <button
                            onClick={() => start("pro")}
                            disabled={pendingId !== null}
                            data-testid={`inline-checkout-pro-${retailer.id}`}
                            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#c8a96a] hover:bg-[#c8a96a] hover:text-[#0a0a0b] disabled:opacity-60 text-[#c8a96a] text-[11px] tracking-[0.22em] uppercase rounded-sm transition-colors"
                        >
                            {pendingId === "pro" && <Loader2 size={12} className="animate-spin" />}
                            {pendingId === "pro" ? "…" : "Pro · $39"}
                        </button>
                    </div>
                </div>
            </article>
        );
    }

    return (
        <article
            className="ewi-card relative p-6 md:p-8 flex flex-col gap-5"
            data-testid={`retailer-card-${retailer.id}`}
        >
            <div className="flex items-start justify-between gap-4">
                <div className="flex items-baseline gap-4">
                    <span
                        className="font-serif-display text-[#c8a96a] text-2xl tabular-nums"
                        data-testid={`retailer-rank-${retailer.id}`}
                    >
                        {String(rank).padStart(2, "0")}
                    </span>
                    <div>
                        <h3 className="font-serif-display text-2xl text-[#e8e6e1] leading-none">
                            {retailer.name}
                        </h3>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                            <TagPill>{retailer.fit_profile} fit</TagPill>
                            <TagPill>{retailer.style_profile}</TagPill>
                            <TagPill>${retailer.price_min}–${retailer.price_max}</TagPill>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col items-end gap-2">
                    <ConfidenceRing value={score.total} />
                    <button
                        onClick={() => onBookmark?.(retailer.id)}
                        className="text-[#8a8577] hover:text-[#c8a96a] transition-colors"
                        data-testid={`bookmark-btn-${retailer.id}`}
                        aria-label="Bookmark retailer"
                    >
                        {isBookmarked ? (
                            <BookmarkCheck size={16} className="text-[#c8a96a]" />
                        ) : (
                            <Bookmark size={16} />
                        )}
                    </button>
                </div>
            </div>

            <div className="ewi-rule" />

            <p
                className="text-sm leading-relaxed text-[#b5b0a1]"
                data-testid={`retailer-rationale-${retailer.id}`}
            >
                {rationale}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                <ScoreBar label="Price match" value={score.price_match} max={25} testId={`score-price-${retailer.id}`} />
                <ScoreBar label="Fit alignment" value={score.fit_alignment} max={25} testId={`score-fit-${retailer.id}`} />
                <ScoreBar label="Style compatibility" value={score.style_compatibility} max={20} testId={`score-style-${retailer.id}`} />
                <ScoreBar label="Category strength" value={score.category_strength} max={15} testId={`score-category-${retailer.id}`} />
                <ScoreBar label="Consistency & quality" value={score.consistency_quality} max={15} testId={`score-quality-${retailer.id}`} />
            </div>

            <div className="pt-2">
                <button
                    className="inline-flex items-center gap-2 text-xs tracking-[0.18em] uppercase text-[#8a8577] hover:text-[#c8a96a] transition-colors"
                    data-testid={`view-items-btn-${retailer.id}`}
                    disabled
                    title="Affiliate / retailer API integration — coming soon"
                >
                    View items <ExternalLink size={12} />
                </button>
            </div>
        </article>
    );
}

function TagPill({ children, muted }) {
    return (
        <span
            className={`text-[10px] tracking-[0.15em] uppercase border px-2 py-0.5 rounded-sm ${
                muted
                    ? "text-[#5a5548] border-[#1d1d20]"
                    : "text-[#8a8577] border-[#26251f]"
            }`}
        >
            {children}
        </span>
    );
}

function ConfidenceRing({ value }) {
    const size = 58;
    const stroke = 3;
    const radius = (size - stroke) / 2;
    const circ = 2 * Math.PI * radius;
    const offset = circ - (value / 100) * circ;
    return (
        <div className="relative" style={{ width: size, height: size }}>
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={radius} stroke="#1d1d20" strokeWidth={stroke} fill="none" />
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="#c8a96a"
                    strokeWidth={stroke}
                    fill="none"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    className="transition-all duration-700"
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[15px] font-semibold text-[#e8e6e1] tabular-nums">
                    {value}
                </span>
                <span className="text-[8px] tracking-[0.2em] uppercase text-[#6f6a5c] -mt-0.5">
                    Conf.
                </span>
            </div>
        </div>
    );
}
