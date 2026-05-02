import { useState } from "react";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Search } from "lucide-react";

const ITEM_TYPES = [
    "blazer",
    "suit",
    "trousers",
    "shirt",
    "coat",
    "shoes",
];
const FITS = ["slim", "tailored", "relaxed"];
const STYLES = ["classic", "modern", "minimalist"];
const OCCASIONS = ["work", "formal", "casual", "travel"];

export default function SearchForm({ onSearch, loading }) {
    const [form, setForm] = useState({
        item_type: "blazer",
        price_min: 200,
        price_max: 900,
        fit: "tailored",
        style: "classic",
        color: "",
        fabric: "",
        occasion: "work",
        body_type: "",
    });

    const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

    const submit = (e) => {
        e.preventDefault();
        onSearch({
            ...form,
            price_min: Number(form.price_min) || 0,
            price_max: Number(form.price_max) || 2000,
        });
    };

    return (
        <form
            onSubmit={submit}
            className="ewi-card p-6 md:p-8"
            data-testid="source-search-form"
        >
            <div className="flex items-baseline justify-between mb-6">
                <div>
                    <p className="text-[10px] tracking-[0.3em] uppercase text-[#c8a96a]">
                        Source an item
                    </p>
                    <h2 className="font-serif-display text-2xl text-[#e8e6e1] mt-1">
                        Sourcing parameters
                    </h2>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                <Field label="Item type">
                    <Select value={form.item_type} onValueChange={set("item_type")}>
                        <SelectTrigger
                            data-testid="input-item-type"
                            className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]">
                            {ITEM_TYPES.map((t) => (
                                <SelectItem key={t} value={t} data-testid={`option-item-${t}`}>
                                    {t.charAt(0).toUpperCase() + t.slice(1)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>

                <Field label="Fit preference">
                    <Select value={form.fit} onValueChange={set("fit")}>
                        <SelectTrigger
                            data-testid="input-fit"
                            className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]">
                            {FITS.map((t) => (
                                <SelectItem key={t} value={t} data-testid={`option-fit-${t}`}>
                                    {t.charAt(0).toUpperCase() + t.slice(1)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>

                <Field label="Price min (USD)">
                    <Input
                        type="number"
                        min={0}
                        value={form.price_min}
                        onChange={(e) => set("price_min")(e.target.value)}
                        data-testid="input-price-min"
                        className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                    />
                </Field>
                <Field label="Price max (USD)">
                    <Input
                        type="number"
                        min={0}
                        value={form.price_max}
                        onChange={(e) => set("price_max")(e.target.value)}
                        data-testid="input-price-max"
                        className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                    />
                </Field>

                <Field label="Style direction">
                    <Select value={form.style} onValueChange={set("style")}>
                        <SelectTrigger
                            data-testid="input-style"
                            className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]">
                            {STYLES.map((t) => (
                                <SelectItem key={t} value={t} data-testid={`option-style-${t}`}>
                                    {t.charAt(0).toUpperCase() + t.slice(1)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>

                <Field label="Occasion">
                    <Select value={form.occasion} onValueChange={set("occasion")}>
                        <SelectTrigger
                            data-testid="input-occasion"
                            className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]">
                            {OCCASIONS.map((t) => (
                                <SelectItem key={t} value={t} data-testid={`option-occasion-${t}`}>
                                    {t.charAt(0).toUpperCase() + t.slice(1)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Field>

                <Field label="Color (optional)">
                    <Input
                        value={form.color}
                        onChange={(e) => set("color")(e.target.value)}
                        placeholder="e.g. navy"
                        data-testid="input-color"
                        className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                    />
                </Field>
                <Field label="Fabric (optional)">
                    <Input
                        value={form.fabric}
                        onChange={(e) => set("fabric")(e.target.value)}
                        placeholder="e.g. wool hopsack"
                        data-testid="input-fabric"
                        className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1]"
                    />
                </Field>
            </div>

            <div className="mt-8 pt-6 border-t border-[#161618] flex justify-end">
                <button
                    type="submit"
                    disabled={loading}
                    data-testid="submit-search-btn"
                    className="inline-flex items-center gap-2 px-8 py-3 bg-[#c8a96a] hover:bg-[#d4b879] disabled:opacity-50 text-[#0a0a0b] text-xs tracking-[0.22em] uppercase rounded-sm transition-colors"
                >
                    <Search size={14} />
                    {loading ? "Compiling…" : "Run sourcing"}
                </button>
            </div>
        </form>
    );
}

function Field({ label, children }) {
    return (
        <div className="flex flex-col gap-2">
            <Label className="text-[10px] tracking-[0.2em] uppercase text-[#8a8577]">
                {label}
            </Label>
            {children}
        </div>
    );
}
