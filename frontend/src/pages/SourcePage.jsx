import { useState } from "react";
import { Link } from "react-router-dom";
import SearchForm from "@/components/source/SearchForm";
import RetailerCard from "@/components/source/RetailerCard";
import { api, getUserId } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Save, Sparkles } from "lucide-react";

export default function SourcePage() {
    const [loading, setLoading] = useState(false);
    const [query, setQuery] = useState(null);
    const [results, setResults] = useState([]);
    const [meta, setMeta] = useState({ tier: "free", unlocked_count: 2 });
    const [bookmarked, setBookmarked] = useState({});
    const { user, tier } = useAuth();

    const runSearch = async (form) => {
        try {
            setLoading(true);
            const { data } = await api.post("/source/search", form);
            setResults(data.results);
            setMeta({ tier: data.tier, unlocked_count: data.unlocked_count });
            setQuery(form);
            refreshBookmarks();
            toast.success("Sourcing complete");
        } catch {
            toast.error("Sourcing failed. Try again.");
        } finally {
            setLoading(false);
        }
    };

    const refreshBookmarks = async () => {
        try {
            const cfg = user ? {} : { params: { user_id: getUserId() } };
            const { data } = await api.get("/bookmarks", cfg);
            const map = {};
            data.forEach((b) => (map[b.retailer_id] = b.id));
            setBookmarked(map);
        } catch {
            // silent
        }
    };

    const toggleBookmark = async (rid) => {
        const existing = bookmarked[rid];
        try {
            if (existing) {
                const cfg = user ? {} : { params: { user_id: getUserId() } };
                await api.delete(`/bookmarks/${existing}`, cfg);
                toast.success("Bookmark removed");
            } else {
                const body = user
                    ? { retailer_id: rid }
                    : { user_id: getUserId(), retailer_id: rid };
                await api.post("/bookmarks", body);
                toast.success("Retailer bookmarked");
            }
            refreshBookmarks();
        } catch {
            toast.error("Bookmark action failed");
        }
    };

    const saveSource = async () => {
        if (!query || !results.length) return;
        try {
            const body = {
                query,
                retailer_ids: results
                    .filter((r) => !r.locked)
                    .map((r) => r.retailer.id),
                label: `${query.item_type} · ${query.fit}`,
            };
            if (!user) body.user_id = getUserId();
            await api.post("/saved-sources", body);
            toast.success("Sourcing saved to library");
        } catch {
            toast.error("Save failed");
        }
    };

    return (
        <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16" data-testid="source-page">
            <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                Source desk
            </p>
            <h1 className="font-serif-display text-5xl md:text-6xl mt-4 text-[#e8e6e1]">
                Run a sourcing query.
            </h1>
            <p className="mt-5 max-w-2xl text-[#8a8577] leading-relaxed">
                Specify parameters. EWI scores each retailer across five dimensions and
                returns ranked, confidence-scored guidance.
            </p>

            {tier === "free" && (
                <div
                    className="mt-8 ewi-card p-5 flex items-center justify-between gap-4 border-[#2c2a24]"
                    data-testid="free-tier-banner"
                >
                    <div className="flex items-center gap-3">
                        <Sparkles size={16} className="text-[#c8a96a]" />
                        <p className="text-sm text-[#b5b0a1]">
                            Free access: top 2 full retailers · ranks 3–5 locked.{" "}
                            <Link to="/pricing" className="text-[#c8a96a] ewi-link">
                                Unlock full scoring
                            </Link>
                        </p>
                    </div>
                </div>
            )}

            <div className="mt-12">
                <SearchForm onSearch={runSearch} loading={loading} />
            </div>

            {results.length > 0 && (
                <section className="mt-16" data-testid="source-results">
                    <div className="flex items-baseline justify-between mb-8">
                        <div>
                            <p className="text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                                Ranked recommendations
                            </p>
                            <h2 className="font-serif-display text-3xl text-[#e8e6e1] mt-2">
                                Top {results.length} retailers · {meta.unlocked_count} unlocked
                            </h2>
                        </div>
                        <button
                            onClick={saveSource}
                            data-testid="save-current-sourcing-btn"
                            className="inline-flex items-center gap-2 px-5 py-2.5 text-[11px] tracking-[0.2em] uppercase text-[#e8e6e1] border border-[#26251f] hover:border-[#c8a96a] hover:text-[#c8a96a] rounded-sm transition-colors"
                        >
                            <Save size={14} /> Save to library
                        </button>
                    </div>

                    <div className="flex flex-col gap-6">
                        {results.map((rec, i) => (
                            <RetailerCard
                                key={rec.retailer.id}
                                rank={i + 1}
                                rec={rec}
                                isBookmarked={!!bookmarked[rec.retailer.id]}
                                onBookmark={toggleBookmark}
                            />
                        ))}
                    </div>
                </section>
            )}

            {!results.length && !loading && (
                <div
                    className="mt-16 ewi-card p-16 text-center"
                    data-testid="source-empty-state"
                >
                    <p className="text-[#8a8577] text-sm max-w-md mx-auto leading-relaxed">
                        Results will appear here. Set your parameters above and the sourcing
                        desk will compile ranked retailers with full scoring transparency.
                    </p>
                </div>
            )}
        </div>
    );
}
