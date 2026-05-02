import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "@/lib/api";
import { ArrowLeft, Compass } from "lucide-react";
import SourcingDialog from "@/components/source/SourcingDialog";

export default function GuideDetailPage() {
    const { guideId } = useParams();
    const [guide, setGuide] = useState(null);
    const [open, setOpen] = useState(false);

    useEffect(() => {
        api.get(`/guides/${guideId}`).then((r) => setGuide(r.data));
    }, [guideId]);

    if (!guide) {
        return (
            <div className="mx-auto max-w-7xl px-6 lg:px-10 py-16" data-testid="guide-detail-loading">
                <p className="text-sm text-[#8a8577]">Loading guide…</p>
            </div>
        );
    }

    return (
        <div
            className="mx-auto max-w-5xl px-6 lg:px-10 py-16"
            data-testid={`guide-detail-page-${guide.id}`}
        >
            <Link
                to="/guides"
                data-testid="back-to-guides"
                className="inline-flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-[#8a8577] hover:text-[#c8a96a] transition-colors"
            >
                <ArrowLeft size={14} /> All guides
            </Link>

            <p className="mt-10 text-[11px] tracking-[0.35em] uppercase text-[#c8a96a]">
                {guide.category}
            </p>
            <h1 className="font-serif-display text-5xl md:text-6xl mt-4 text-[#e8e6e1] leading-[1.02]">
                {guide.title}
            </h1>
            <p className="mt-4 text-xl text-[#8a8577] italic font-serif-display">
                {guide.subtitle}
            </p>

            <div className="mt-10 ewi-card p-8">
                <p className="text-[#b5b0a1] leading-relaxed">{guide.notes}</p>

                <div className="mt-8 pt-6 border-t border-[#1a1a1c] grid grid-cols-2 md:grid-cols-4 gap-6">
                    <Meta k="Fit target" v={guide.fit_target} />
                    <Meta k="Style target" v={guide.style_target} />
                    <Meta k="Price floor" v={`$${guide.price_min}`} />
                    <Meta k="Price ceiling" v={`$${guide.price_max}`} />
                </div>
            </div>

            <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center gap-6 justify-between ewi-card p-8">
                <div>
                    <p className="text-[10px] tracking-[0.3em] uppercase text-[#c8a96a]">
                        EWI Source
                    </p>
                    <p className="mt-2 font-serif-display text-2xl text-[#e8e6e1]">
                        Translate this guide into retailer guidance.
                    </p>
                </div>
                <button
                    onClick={() => setOpen(true)}
                    data-testid="open-ewi-source-btn"
                    className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#c8a96a] hover:bg-[#d4b879] text-[#0a0a0b] text-xs tracking-[0.22em] uppercase rounded-sm transition-colors"
                >
                    <Compass size={14} /> View via EWI Source
                </button>
            </div>

            <SourcingDialog open={open} onOpenChange={setOpen} guide={guide} />
        </div>
    );
}

function Meta({ k, v }) {
    return (
        <div>
            <p className="text-[10px] tracking-[0.25em] uppercase text-[#6f6a5c]">{k}</p>
            <p className="mt-2 text-sm text-[#e8e6e1] capitalize">{v}</p>
        </div>
    );
}
