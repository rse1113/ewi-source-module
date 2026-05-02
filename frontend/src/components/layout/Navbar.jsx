import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, X, LogOut, User as UserIcon } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const links = [
    { to: "/", label: "Overview", end: true },
    { to: "/source", label: "Source" },
    { to: "/guides", label: "Guides" },
    { to: "/saved", label: "Saved" },
    { to: "/pricing", label: "Pricing" },
];

export default function Navbar() {
    const [open, setOpen] = useState(false);
    const { user, tier, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        await logout();
        navigate("/");
    };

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

                <div className="hidden md:flex items-center gap-4">
                    {user ? (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button
                                    data-testid="user-menu-trigger"
                                    className="flex items-center gap-3 ewi-link text-[13px] text-[#b5b0a1]"
                                >
                                    {user.picture ? (
                                        <img
                                            src={user.picture}
                                            alt=""
                                            className="w-7 h-7 rounded-full object-cover border border-[#26251f]"
                                        />
                                    ) : (
                                        <UserIcon size={16} />
                                    )}
                                    <span className="hidden lg:inline">{user.name || user.email}</span>
                                    {tier !== "free" && (
                                        <span
                                            className="text-[9px] tracking-[0.2em] uppercase px-2 py-0.5 border border-[#c8a96a] text-[#c8a96a] rounded-sm"
                                            data-testid="user-tier-badge"
                                        >
                                            {tier}
                                        </span>
                                    )}
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="bg-[#0e0e10] border-[#26251f] text-[#e8e6e1] min-w-[200px]"
                            >
                                <DropdownMenuItem disabled className="text-[#8a8577] text-xs">
                                    {user.email}
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-[#26251f]" />
                                <DropdownMenuItem asChild className="cursor-pointer focus:bg-[#1a1a1c]">
                                    <Link to="/account" data-testid="menu-account-link" className="w-full">
                                        <UserIcon size={14} className="mr-2" /> Account & billing
                                    </Link>
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-[#26251f]" />
                                <DropdownMenuItem
                                    onClick={handleLogout}
                                    data-testid="logout-btn"
                                    className="cursor-pointer focus:bg-[#1a1a1c] focus:text-[#c8a96a]"
                                >
                                    <LogOut size={14} className="mr-2" /> Sign out
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : (
                        <Link
                            to="/login"
                            data-testid="nav-login-link"
                            className="text-[11px] tracking-[0.22em] uppercase text-[#c8a96a] ewi-link"
                        >
                            Sign in
                        </Link>
                    )}
                </div>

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
                        <div className="pt-3 border-t border-[#161618]">
                            {user ? (
                                <button
                                    onClick={() => { setOpen(false); handleLogout(); }}
                                    data-testid="mobile-logout-btn"
                                    className="text-sm text-[#c8a96a]"
                                >
                                    Sign out ({user.email})
                                </button>
                            ) : (
                                <Link
                                    to="/login"
                                    onClick={() => setOpen(false)}
                                    data-testid="mobile-nav-login-link"
                                    className="text-sm text-[#c8a96a]"
                                >
                                    Sign in
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </header>
    );
}
