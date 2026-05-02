import { Bookmark, BookmarkCheck, ExternalLink } from "lucide-react";
import ScoreBar from "./ScoreBar";

export default function RetailerCard({
    rank,
    rec,
    onBookmark,
    isBookmarked,
}) {
    const { retailer, score, rationale } = rec;
    return (
        <article
            className="ewi-card relative p-6 md:p-8 flex flex-col gap-5"
            data-testid={`retailer-card-${retailer.id}`}
        >
            {/* Header */}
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
                            <TagPill>
                                ${retailer.price_min}–${retailer.price_max}
                            </TagPill>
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

            {/* Rationale */}
            <p
                className="text-sm leading-relaxed text-[#b5b0a1]"
                data-testid={`retailer-rationale-${retailer.id}`}
            >
                {rationale}
            </p>

            {/* Score breakdown */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-3">
                <ScoreBar
                    label="Price match"
                    value={score.price_match}
                    max={25}
                    testId={`score-price-${retailer.id}`}
                />
                <ScoreBar
                    label="Fit alignment"
                    value={score.fit_alignment}
                    max={25}
                    testId={`score-fit-${retailer.id}`}
                />
                <ScoreBar
                    label="Style compatibility"
                    value={score.style_compatibility}
                    max={20}
                    testId={`score-style-${retailer.id}`}
                />
                <ScoreBar
                    label="Category strength"
                    value={score.category_strength}
                    max={15}
                    testId={`score-category-${retailer.id}`}
                />
                <ScoreBar
                    label="Consistency & quality"
                    value={score.consistency_quality}
                    max={15}
                    testId={`score-quality-${retailer.id}`}
                />
            </div>

            {/* Optional future CTA */}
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

function TagPill({ children }) {
    return (
        <span className="text-[10px] tracking-[0.15em] uppercase text-[#8a8577] border border-[#26251f] px-2 py-0.5 rounded-sm">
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
                <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke="#1d1d20"
                    strokeWidth={stroke}
                    fill="none"
                />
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
