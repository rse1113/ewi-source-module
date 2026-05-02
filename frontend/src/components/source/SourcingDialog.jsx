import { useEffect, useState } from "react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { api, getUserId } from "@/lib/api";
import { toast } from "sonner";
import RetailerCard from "./RetailerCard";
import { Save } from "lucide-react";

export default function SourcingDialog({ open, onOpenChange, guide }) {
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState([]);
    const [query, setQuery] = useState(null);
    const [queryId, setQueryId] = useState(null);
    const [bookmarked, setBookmarked] = useState({});

    useEffect(() => {
        if (!open || !guide) return;
        const run = async () => {
            try {
                setLoading(true);
                const { data } = await api.post(`/source/guide/${guide.id}`);
                setResults(data.results.slice(0, 5));
                setQueryId(data.query_id);
                setQuery({
                    item_type: guide.category,
                    price_min: guide.price_min,
                    price_max: guide.price_max,
                    fit: guide.fit_target,
                    style: guide.style_target,
                });
            } catch (e) {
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
            const { data } = await api.get("/bookmarks", {
                params: { user_id: getUserId() },
            });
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
                await api.delete(`/bookmarks/${existing}`, {
                    params: { user_id: getUserId() },
                });
                toast.success("Bookmark removed");
            } else {
                await api.post("/bookmarks", {
                    user_id: getUserId(),
                    retailer_id: retailerId,
                });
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
            await api.post("/saved-sources", {
                user_id: getUserId(),
                query,
                retailer_ids: results.map((r) => r.retailer.id),
                label: guide?.title,
            });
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
