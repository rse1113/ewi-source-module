import { useEffect, useState } from "react";
import { api, getUserId } from "@/lib/api";
import { toast } from "sonner";
import { Bookmark, Trash2 } from "lucide-react";

export default function SavedPage() {
    const [sources, setSources] = useState([]);
    const [bookmarks, setBookmarks] = useState([]);
    const [retailers, setRetailers] = useState({});
    const [loading, setLoading] = useState(true);

    const load = async () => {
        try {
            setLoading(true);
            const uid = getUserId();
            const [s, b, r] = await Promise.all([
                api.get("/saved-sources", { params: { user_id: uid } }),
                api.get("/bookmarks", { params: { user_id: uid } }),
                api.get("/retailers"),
            ]);
            const retailerMap = {};
            r.data.forEach((x) => (retailerMap[x.id] = x));
            setRetailers(retailerMap);
            setSources(s.data);
            setBookmarks(b.data);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const removeSource = async (id) => {
        await api.delete(`/saved-sources/${id}`, { params: { user_id: getUserId() } });
        toast.success("Removed from library");
        load();
    };
    const removeBookmark = async (id) => {
        await api.delete(`/bookmarks/${id}`, { params: { user_id: getUserId() } });
        toast.success("Bookmark removed");
        load();
    };

    return (
        <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16" data-testid="saved-page">
            <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                Your desk
            </p>
            <h1 className="font-serif-display text-5xl md:text-6xl mt-4 text-[#e8e6e1]">
                Saved sourcing.
            </h1>
            <p className="mt-5 max-w-2xl text-[#8a8577] leading-relaxed">
                Your private library of sourcing results and bookmarked retailers.
            </p>

            {loading && (
                <p className="mt-12 text-sm text-[#8a8577]" data-testid="saved-loading">
                    Loading…
                </p>
            )}

            {/* Bookmarked retailers */}
            <section className="mt-14" data-testid="bookmarked-retailers-section">
                <h2 className="font-serif-display text-2xl text-[#e8e6e1] flex items-center gap-3">
                    <Bookmark size={18} className="text-[#c8a96a]" />
                    Preferred retailers
                </h2>
                {bookmarks.length === 0 && !loading ? (
                    <p className="mt-4 text-sm text-[#6f6a5c]" data-testid="no-bookmarks">
                        No retailers bookmarked yet.
                    </p>
                ) : (
                    <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {bookmarks.map((b) => {
                            const r = retailers[b.retailer_id];
                            if (!r) return null;
                            return (
                                <div
                                    key={b.id}
                                    className="ewi-card p-5 flex items-start justify-between gap-4"
                                    data-testid={`bookmark-item-${r.id}`}
                                >
                                    <div>
                                        <p className="font-serif-display text-xl text-[#e8e6e1]">
                                            {r.name}
                                        </p>
                                        <p className="text-[11px] tracking-[0.2em] uppercase text-[#6f6a5c] mt-2">
                                            {r.fit_profile} · {r.style_profile} · ${r.price_min}–${r.price_max}
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => removeBookmark(b.id)}
                                        data-testid={`remove-bookmark-${r.id}`}
                                        className="text-[#6f6a5c] hover:text-[#c8a96a] transition-colors"
                                        aria-label="Remove bookmark"
                                    >
                                        <Trash2 size={14} />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Saved sourcing results */}
            <section className="mt-16" data-testid="saved-sources-section">
                <h2 className="font-serif-display text-2xl text-[#e8e6e1]">
                    Sourcing library
                </h2>
                {sources.length === 0 && !loading ? (
                    <p className="mt-4 text-sm text-[#6f6a5c]" data-testid="no-sources">
                        No saved sourcing results yet.
                    </p>
                ) : (
                    <div className="mt-6 flex flex-col gap-4">
                        {sources.map((s) => (
                            <div
                                key={s.id}
                                className="ewi-card p-6 flex items-start justify-between gap-4"
                                data-testid={`saved-source-${s.id}`}
                            >
                                <div className="flex-1">
                                    <p className="font-serif-display text-xl text-[#e8e6e1]">
                                        {s.label || `${s.query.item_type} · ${s.query.fit}`}
                                    </p>
                                    <div className="mt-2 flex flex-wrap gap-2">
                                        <Tag>${s.query.price_min}–${s.query.price_max}</Tag>
                                        <Tag>{s.query.fit}</Tag>
                                        <Tag>{s.query.style}</Tag>
                                    </div>
                                    <p className="mt-3 text-[11px] tracking-[0.15em] uppercase text-[#6f6a5c]">
                                        Top:{" "}
                                        {s.retailer_ids
                                            .slice(0, 3)
                                            .map((id) => retailers[id]?.name || id)
                                            .join(" · ")}
                                    </p>
                                </div>
                                <button
                                    onClick={() => removeSource(s.id)}
                                    data-testid={`remove-source-${s.id}`}
                                    className="text-[#6f6a5c] hover:text-[#c8a96a] transition-colors"
                                    aria-label="Remove saved source"
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}

function Tag({ children }) {
    return (
        <span className="text-[10px] tracking-[0.15em] uppercase text-[#8a8577] border border-[#26251f] px-2 py-0.5 rounded-sm">
            {children}
        </span>
    );
}
