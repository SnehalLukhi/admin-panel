"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useTheme } from "next-themes";
import {
  Bot, ChevronDown, Coins, CreditCard, FolderTree, History, Home, Images, LayoutDashboard, LayoutTemplate, LogOut, Menu, Moon, ScrollText, Settings, ShieldCheck, Smartphone, Sun, Users, Puzzle,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { signOut } from "@/actions/auth";
import { moduleIcon } from "@/components/admin/icons";
import { cn } from "@/lib/utils";

export interface ShellModule {
  key: string;
  name: string;
  icon: string;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  hidden?: boolean;
}

function buildNav(modules: ShellModule[], perms: { audit: boolean; admins: boolean }) {
  const groups: { title: string; collapsible?: boolean; items: NavItem[] }[] = [
    { title: "Overview", items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }] },
    {
      title: "Content",
      items: [
        { href: "/categories", label: "Categories", icon: FolderTree },
        { href: "/templates", label: "Templates", icon: LayoutTemplate },
        { href: "/home-screen", label: "Home screen", icon: Home },
        { href: "/media", label: "Media library", icon: Images },
      ],
    },
    {
      title: "Browse by type",
      collapsible: true,
      items: modules.map((m) => ({ href: `/modules/${m.key}`, label: m.name, icon: moduleIcon(m.icon) })),
    },
    {
      title: "Users & money",
      items: [
        { href: "/users", label: "Users & devices", icon: Users },
        { href: "/history", label: "Generation history", icon: History },
        { href: "/credits", label: "Tokens & costs", icon: Coins },
        { href: "/billing", label: "Subscriptions", icon: CreditCard },
      ],
    },
    {
      title: "Settings",
      collapsible: true,
      items: [
        { href: "/app", label: "App management", icon: Smartphone },
        { href: "/ai-config", label: "AI configuration", icon: Bot },
        { href: "/settings", label: "App settings", icon: Settings },
        { href: "/modules-config", label: "Content types", icon: Puzzle },
      ],
    },
    {
      title: "Team & security",
      items: [
        { href: "/admins", label: "Admins & roles", icon: ShieldCheck, hidden: !perms.admins },
        { href: "/audit", label: "Audit logs", icon: ScrollText, hidden: !perms.audit },
      ],
    },
  ];
  return groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.hidden) })).filter((g) => g.items.length);
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/categories") return pathname === "/categories" || pathname.startsWith("/categories/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavGroup({ group, pathname, onNavigate }: { group: ReturnType<typeof buildNav>[number]; pathname: string; onNavigate?: () => void }) {
  const hasActive = group.items.some((i) => isActive(pathname, i.href));
  const [open, setOpen] = useState(false);
  const expanded = !group.collapsible || open || hasActive;
  return (
    <div>
      {group.collapsible ? (
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={expanded} className="eyebrow mb-1.5 flex w-full items-center justify-between px-2.5 hover:text-foreground">
          {group.title}
          <ChevronDown className={cn("size-3.5 transition-transform", expanded && "rotate-180")} />
        </button>
      ) : (
        <p className="eyebrow mb-1.5 px-2.5">{group.title}</p>
      )}
      {expanded && (
        <ul className="space-y-0.5">
          {group.items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors duration-150",
                    active
                      ? "bg-primary/10 font-semibold text-primary before:absolute before:top-1.5 before:bottom-1.5 before:-left-3 before:w-0.5 before:rounded-full before:bg-primary"
                      : "font-medium text-muted-foreground hover:bg-muted/80 hover:text-foreground",
                  )}
                >
                  <item.icon className={cn("size-4 shrink-0 transition-colors", active ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                  <span className="truncate">{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function NavList({ groups, pathname, onNavigate }: { groups: ReturnType<typeof buildNav>; pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {groups.map((g) => (
        <NavGroup key={g.title} group={g} pathname={pathname} onNavigate={onNavigate} />
      ))}
    </nav>
  );
}

function sectionLabel(groups: ReturnType<typeof buildNav>, pathname: string) {
  const all = groups.flatMap((g) => g.items).filter((i) => isActive(pathname, i.href));
  // Prefer the most specific match (longest href).
  return all.sort((a, b) => b.href.length - a.href.length)[0]?.label ?? "Dashboard";
}

function SidebarUser({ user }: { user: { name: string; email: string; role: string } }) {
  return (
    <div className="shrink-0 border-t p-3">
      <div className="flex items-center gap-2.5 rounded-md px-1.5 py-1">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{user.name.slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[13px] font-medium">{user.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground capitalize">{user.role.replace("_", " ")}</span>
        </span>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <Link href="/" className="flex h-14 shrink-0 items-center gap-2.5 border-b px-4">
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-[11px] font-bold tracking-tight text-primary-foreground shadow-sm shadow-primary/30">AI</span>
      <span className="leading-tight">
        <span className="block text-[13px] font-semibold tracking-tight">Photography</span>
        <span className="block text-[11px] font-medium text-muted-foreground">Global Admin</span>
      </span>
    </Link>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  return (
    <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
      <Sun className="hidden size-4 dark:block" />
      <Moon className="size-4 dark:hidden" />
    </Button>
  );
}

export function Shell({
  children,
  modules,
  user,
  perms,
}: {
  children: ReactNode;
  modules: ShellModule[];
  user: { name: string; email: string; role: string };
  perms: { audit: boolean; admins: boolean };
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const groups = buildNav(modules, perms);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="glass sticky top-0 hidden h-screen flex-col border-r bg-sidebar text-sidebar-foreground shadow-none lg:flex">
        <Brand />
        <NavList groups={groups} pathname={pathname} />
        <SidebarUser user={user} />
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-72 gap-0 border-r bg-popover/95 p-0 backdrop-blur-xl sm:max-w-72" showCloseButton={false}>
          <SheetHeader className="sr-only">
            <SheetTitle>Navigation</SheetTitle>
            <SheetDescription>Admin panel sections</SheetDescription>
          </SheetHeader>
          <Brand />
          <NavList groups={groups} pathname={pathname} onNavigate={() => setOpen(false)} />
          <SidebarUser user={user} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/70 px-3 backdrop-blur-xl backdrop-saturate-150 sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Menu />
          </Button>
          <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <span className="hidden text-muted-foreground sm:inline">Admin</span>
            <span className="hidden text-muted-foreground/60 sm:inline">/</span>
            <span className="truncate font-semibold">{sectionLabel(groups, pathname)}</span>
          </div>
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="ghost" className="h-9 gap-2 px-2" />}>
              <span className="flex size-6 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">{user.name.slice(0, 1).toUpperCase()}</span>
              <span className="hidden max-w-40 truncate text-sm sm:block">{user.name}</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel className="space-y-0.5">
                  <span className="block truncate text-sm font-medium text-foreground">{user.name}</span>
                  <span className="block truncate">{user.email}</span>
                  <span className="block capitalize">{user.role.replace("_", " ")}</span>
                </DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <form action={signOut}>
                <button type="submit" className="w-full">
                  <DropdownMenuItem>
                    <LogOut /> Sign out
                  </DropdownMenuItem>
                </button>
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
