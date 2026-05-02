import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";

const links = [
    { to: "/", label: "Overview", end: true },
    { to: "/source", label: "Source" },
    { to: "/guides", label: "Guides" },
    { to: "/saved", label: "Saved" },
    { to: "/pricing", label: "Pricing" },
];

export default function Navbar() {
    const [open, setOpen] = useState(false);
    return (
        <header
            className="sticky top-0 z-40 border-b border-[#161618] bg-[#0a0a0b]/85 backdrop-blur-xl"
            data-testid="ewi-navbar"
        >
            <div className="mx-auto max-w-7xl px-6 lg:px-10 h-16 flex items-center justify-between">
                <Link to="/" className="flex items-baseline gap-2" data-testid="ewi-logo-link">
                    <span className="font-serif-display text-xl text-[#e8e6e1] tracking-tight">
                        EWI
                    </span>
                    <span className="text-[10px] tracking-[0.3em] uppercase text-[#8a8577]">
                        Source
                    </span>
                </Link>

                <nav className="hidden md:flex items-center gap-10">
                    {links.map((l) => (
                        <NavLink
                            key={l.to}
                            to={l.to}
                            end={l.end}
                            data-testid={`nav-link-${l.label.toLowerCase()}`}
                            className={({ isActive }) =>
                                `text-[13px] tracking-wide ewi-link transition-colors ${
                                    isActive ? "text-[#c8a96a]" : "text-[#b5b0a1] hover:text-[#e8e6e1]"
                                }`
                            }
                        >
                            {l.label}
                        </NavLink>
                    ))}
                </nav>

                <button
                    className="md:hidden text-[#b5b0a1]"
                    onClick={() => setOpen((v) => !v)}
                    data-testid="mobile-menu-toggle"
                    aria-label="Toggle menu"
                >
                    {open ? <X size={20} /> : <Menu size={20} />}
                </button>
            </div>

            {open && (
                <div className="md:hidden border-t border-[#161618] bg-[#0a0a0b]" data-testid="mobile-menu">
                    <div className="px-6 py-4 flex flex-col gap-4">
                        {links.map((l) => (
                            <NavLink
                                key={l.to}
                                to={l.to}
                                end={l.end}
                                onClick={() => setOpen(false)}
                                data-testid={`mobile-nav-link-${l.label.toLowerCase()}`}
                                className={({ isActive }) =>
                                    `text-sm tracking-wide ${
                                        isActive ? "text-[#c8a96a]" : "text-[#b5b0a1]"
                                    }`
                                }
                            >
                                {l.label}
                            </NavLink>
                        ))}
                    </div>
                </div>
            )}
        </header>
    );
}
