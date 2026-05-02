export default function ScoreBar({ label, value, max, testId }) {
    const pct = Math.round((value / max) * 100);
    return (
        <div className="flex flex-col gap-1" data-testid={testId}>
            <div className="flex items-baseline justify-between">
                <span className="text-[11px] tracking-wide uppercase text-[#8a8577]">
                    {label}
                </span>
                <span className="text-[11px] text-[#b5b0a1] tabular-nums">
                    {value}<span className="text-[#5a5548]">/{max}</span>
                </span>
            </div>
            <div className="h-[3px] w-full bg-[#16161a] overflow-hidden rounded-sm">
                <div
                    className="h-full bg-[#c8a96a] transition-all duration-500"
                    style={{ width: `${pct}%` }}
                />
            </div>
        </div>
    );
}
