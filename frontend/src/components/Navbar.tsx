"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, LogOut } from "lucide-react";
import clsx from "clsx";
import { useAuth } from "@/lib/auth";

const navLinks = [
  { href: "/books", label: "Books" },
  { href: "/members", label: "Members" },
  { href: "/loans", label: "Loans" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { isLoggedIn, username, logout } = useAuth();

  // Don't show navbar on login page
  if (pathname === "/login") return null;

  return (
    <nav className="bg-indigo-700 text-white shadow-md">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-4">

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 font-bold text-lg shrink-0">
          <BookOpen size={22} />
          Neighborhood Library
        </Link>

        {/* Nav links */}
        {isLoggedIn && (
          <div className="flex items-center gap-1 ml-2 flex-1">
            {navLinks.map(({ href, label }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={clsx(
                    "px-3 py-1.5 rounded-lg text-sm font-medium transition-colors",
                    active
                      ? "bg-indigo-900/60 text-white"
                      : "text-indigo-100 hover:bg-indigo-600 hover:text-white"
                  )}
                >
                  {label}
                </Link>
              );
            })}
          </div>
        )}

        {/* User + Logout */}
        {isLoggedIn && (
          <div className="flex items-center gap-3 ml-auto">
            <span className="text-indigo-200 text-sm hidden sm:block">
              👤 {username}
            </span>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 text-sm text-indigo-100 hover:text-white hover:bg-indigo-600 px-3 py-1.5 rounded-lg transition-colors"
              title="Sign out"
            >
              <LogOut size={15} />
              Sign out
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
