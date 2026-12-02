"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Flower2,
  Tags,
  LayersIcon,
  MessageSquareText,
  Home,
  GalleryHorizontal,
  Sparkles,
  Newspaper,
  Mail,
  LayoutTemplate,
  CreditCard,
  Heart,
  Truck,
  Phone,
  Image as ImageIcon,
  Settings,
  Users,
  FileClock,
  CalendarDays,
  Contact,
  Menu,
  X,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface SidebarCounts {
  toConfirm: number;
  newOrders: number;
  newEnquiries: number;
  deliveriesToday: number;
}

type Role = "ADMIN" | "EDITOR";
type CountKey = keyof SidebarCounts;

const SECTIONS: { title: string; items: { href: string; label: string; icon: typeof Home; roles: Role[]; count?: CountKey }[] }[] = [
  {
    title: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "EDITOR"] }],
  },
  {
    title: "Sales",
    items: [
      { href: "/admin/payments", label: "Orders & Payments", icon: CreditCard, roles: ["ADMIN", "EDITOR"], count: "toConfirm" },
      { href: "/admin/deliveries", label: "Deliveries", icon: CalendarDays, roles: ["ADMIN", "EDITOR"], count: "deliveriesToday" },
      { href: "/admin/customers", label: "Customers", icon: Contact, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/orders", label: "Enquiries", icon: MessageSquareText, roles: ["ADMIN", "EDITOR"], count: "newEnquiries" },
      { href: "/admin/subscribers", label: "Subscribers", icon: Mail, roles: ["ADMIN", "EDITOR"] },
    ],
  },
  {
    title: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Flower2, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/categories", label: "Categories", icon: Tags, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/collections", label: "Collections", icon: LayersIcon, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/media", label: "Media", icon: ImageIcon, roles: ["ADMIN", "EDITOR"] },
    ],
  },
  {
    title: "Website",
    items: [
      { href: "/admin/storefront", label: "Storefront & Payments", icon: LayoutTemplate, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/hero-slides", label: "Hero Slides", icon: GalleryHorizontal, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/signature-picks", label: "Signature Picks", icon: Sparkles, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/homepage", label: "Homepage Story", icon: Home, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/journal", label: "Journal", icon: Newspaper, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/about", label: "About Us", icon: Heart, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/delivery", label: "Delivery Info", icon: Truck, roles: ["ADMIN", "EDITOR"] },
      { href: "/admin/contact", label: "Contact", icon: Phone, roles: ["ADMIN", "EDITOR"] },
    ],
  },
  {
    title: "System",
    items: [
      { href: "/admin/settings", label: "Settings", icon: Settings, roles: ["ADMIN"] },
      { href: "/admin/users", label: "Admin Users", icon: Users, roles: ["ADMIN"] },
      { href: "/admin/audit-logs", label: "Activity Log", icon: FileClock, roles: ["ADMIN"] },
    ],
  },
];

function NavList({ role, counts, onNavigate }: { role: Role; counts: SidebarCounts; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav className="flex flex-1 flex-col gap-5 overflow-y-auto">
      {SECTIONS.map((section) => {
        const items = section.items.filter((i) => i.roles.includes(role));
        if (!items.length) return null;
        return (
          <div key={section.title} className="flex flex-col gap-0.5">
            <span className="px-3 pb-1 text-[10px] uppercase tracking-label text-white/35">{section.title}</span>
            {items.map((item) => {
              const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
              const Icon = item.icon;
              const n = item.count ? counts[item.count] : 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 text-sm transition-colors",
                    active ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span className="flex-1">{item.label}</span>
                  {n > 0 && (
                    <span
                      className={cn(
                        "min-w-5 px-1.5 py-0.5 text-center text-[10px] font-semibold",
                        item.count === "deliveriesToday" ? "bg-white/15 text-white" : "bg-gold text-soft-black"
                      )}
                    >
                      {n}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
      <a
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className="mt-auto flex items-center gap-3 px-3 py-2 text-sm text-white/60 hover:bg-white/5 hover:text-white"
      >
        <ExternalLink className="h-4 w-4" /> View website
      </a>
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2 px-2">
      <span className="font-serif-display text-xl text-white">KFLORÉ</span>
      <span className="text-[10px] uppercase tracking-label text-white/40">Admin</span>
    </div>
  );
}

export function AdminSidebar({ role, counts }: { role: Role; counts: SidebarCounts }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-white/10 bg-[#1c1c1c] p-5 text-white/80 lg:flex">
      <Brand />
      <NavList role={role} counts={counts} />
    </aside>
  );
}

/** The admin menu on phones and tablets: a button in the header that opens the same navigation as a drawer. */
export function AdminMobileNav({ role, counts }: { role: Role; counts: SidebarCounts }) {
  const [open, setOpen] = useState(false);
  const total = counts.toConfirm + counts.newEnquiries;

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open admin menu"
        className="focus-ring relative flex h-10 w-10 items-center justify-center border border-taupe/30 text-soft-black"
      >
        <Menu className="h-5 w-5" />
        {total > 0 && <span className="absolute -right-1.5 -top-1.5 bg-gold px-1.5 text-[10px] font-semibold text-soft-black">{total}</span>}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-72 max-w-[85vw] flex-col gap-6 bg-[#1c1c1c] p-5 text-white/80">
            <div className="flex items-center justify-between">
              <Brand />
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="focus-ring p-1 text-white/70 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <NavList role={role} counts={counts} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </div>
  );
}
