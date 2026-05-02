import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { api, getUserId } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import RetailerCard from "./RetailerCard";
import { Save, Sparkles } from "lucide-react";

export default function SourcingDialog({ open, onOpenChange, guide }) {
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState([]);
    const [meta, setMeta] = useState({ tier: "free", unlocked_count: 2 });
    const [query, setQuery] = useState(null);
    const [bookmarked, setBookmarked] = useState({});
    const { user, tier } = useAuth();

    useEffect(() => {
        if (!open || !guide) return;
        const run = async () => {
            try {
                setLoading(true);
                const { data } = await api.post(`/source/guide/${guide.id}`);
                setResults(data.results);
                setMeta({ tier: data.tier, unlocked_count: data.unlocked_count });
                setQuery({
                    item_type: guide.category,
                    price_min: guide.price_min,
                    price_max: guide.price_max,
                    fit: guide.fit_target,
                    style: guide.style_target,
                });
            } catch {
                toast.error("Unable to load sourcing recommendations.");
            } finally {
                setLoading(false);
            }
        };
        run();
        refreshBookmarks();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open, guide]);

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

    const toggleBookmark = async (retailerId) => {
        const existing = bookmarked[retailerId];
        try {
            if (existing) {
                const cfg = user ? {} : { params: { user_id: getUserId() } };
                await api.delete(`/bookmarks/${existing}`, cfg);
                toast.success("Bookmark removed");
            } else {
                const body = user
                    ? { retailer_id: retailerId }
                    : { user_id: getUserId(), retailer_id: retailerId };
                await api.post("/bookmarks", body);
                toast.success("Retailer bookmarked");
            }
            refreshBookmarks();
        } catch {
            toast.error("Bookmark action failed.");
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
                label: guide?.title,
            };
            if (!user) body.user_id = getUserId();
            await api.post("/saved-sources", body);
            toast.success("Sourcing result saved");
        } catch {
            toast.error("Unable to save sourcing.");
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="max-w-3xl max-h-[92vh] overflow-y-auto bg-[#0c0c0e] border-[#1d1d20] text-[#e8e6e1] p-0"
                data-testid="sourcing-dialog"
            >
                <div className="px-8 pt-8 pb-4 border-b border-[#161618]">
                    <DialogHeader>
                        <p className="text-[10px] tracking-[0.3em] uppercase text-[#c8a96a]">
                            EWI Source / Panel
                        </p>
                        <DialogTitle
                            className="font-serif-display text-3xl mt-2 text-[#e8e6e1]"
                            data-testid="sourcing-dialog-title"
                        >
                            {guide?.title}
                        </DialogTitle>
                        <DialogDescription className="text-[#8a8577] mt-1">
                            {guide?.subtitle}. Retailers scored on price, fit, style, category
                            strength and construction consistency.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="px-8 py-6 space-y-5">
                    {tier === "free" && !loading && (
                        <div
                            className="ewi-card p-4 flex items-center justify-between gap-4"
                            data-testid="dialog-free-tier-banner"
                        >
                            <div className="flex items-center gap-2.5">
                                <Sparkles size={14} className="text-[#c8a96a]" />
                                <p className="text-xs text-[#b5b0a1]">
                                    Free: 2 unlocked · 3 locked
                                </p>
                            </div>
                            <Link
                                to="/pricing"
                                data-testid="dialog-unlock-link"
                                className="text-[11px] tracking-[0.2em] uppercase text-[#c8a96a] ewi-link"
                            >
                                Unlock full
                            </Link>
                        </div>
                    )}

                    {loading && (
                        <p className="text-sm text-[#8a8577]" data-testid="sourcing-loading">
                            Compiling recommendations…
                        </p>
                    )}

                    {!loading &&
                        results.map((rec, i) => (
                            <RetailerCard
                                key={rec.retailer.id}
                                rank={i + 1}
                                rec={rec}
                                isBookmarked={!!bookmarked[rec.retailer.id]}
                                onBookmark={toggleBookmark}
                            />
                        ))}

                    {!loading && results.length > 0 && (
                        <div className="flex justify-end pt-2">
                            <button
                                onClick={saveSource}
                                data-testid="save-sourcing-btn"
                                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs tracking-[0.18em] uppercase text-[#0a0a0b] bg-[#c8a96a] hover:bg-[#d4b879] transition-colors rounded-sm"
                            >
                                <Save size={14} />
                                Save to library
                            </button>
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
