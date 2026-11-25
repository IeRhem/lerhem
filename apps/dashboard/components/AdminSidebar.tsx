"use client";

import {
  IconArticle,
  IconBriefcase,
  IconInbox,
  IconLayoutDashboard,
  IconLogout,
  IconSettings,
} from "@tabler/icons-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/actions/auth";

const navItems = [
  { href: "/overview", label: "Overview", icon: IconLayoutDashboard },
  { href: "/inquiries", label: "Inquiries", icon: IconInbox },
  { href: "/projects", label: "Clients & Projects", icon: IconBriefcase },
  { href: "/content", label: "Portfolio & Journal", icon: IconArticle },
  { href: "/settings", label: "Contact Settings", icon: IconSettings },
];

export default function AdminSidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-sidebar-border bg-sidebar p-4 text-sidebar-foreground lg:min-h-screen lg:w-64 lg:border-r lg:border-b-0 lg:p-6">
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/overview" className="font-bitcount text-3xl text-secondary">
            leRhem OS
          </Link>
        </div>

        <nav aria-label="Admin navigation" className="flex flex-wrap gap-1.5 lg:flex-col">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-secondary text-secondary-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                }`}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-4 border-t border-sidebar-border pt-4 lg:mt-8">
        <Link
          href="/portal"
          className="mb-2 block rounded-xl px-3.5 py-2 text-xs font-medium text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
        >
          Preview Client Portal &rarr;
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <IconLogout size={18} aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
