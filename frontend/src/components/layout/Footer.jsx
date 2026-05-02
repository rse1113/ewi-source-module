export default function Footer() {
    return (
        <footer
            className="border-t border-[#161618] mt-24"
            data-testid="ewi-footer"
        >
            <div className="mx-auto max-w-7xl px-6 lg:px-10 py-10 flex flex-col md:flex-row justify-between gap-6">
                <div className="flex items-baseline gap-2">
                    <span className="font-serif-display text-lg text-[#e8e6e1]">EWI</span>
                    <span className="text-[10px] tracking-[0.3em] uppercase text-[#8a8577]">Source</span>
                </div>
                <p className="text-xs text-[#6f6a5c] max-w-md leading-relaxed">
                    EWI provides sourcing intelligence — not retail transactions. A private
                    desk for executives acquiring the correct wardrobe.
                </p>
                <p className="text-xs text-[#6f6a5c]">
                    Enterprise inquiries: <span className="text-[#b5b0a1]">inquiries@execwardrobeintel.com</span>
                </p>
            </div>
        </footer>
    );
}
