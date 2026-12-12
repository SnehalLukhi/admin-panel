import Link from "next/link";
import { Coins, FolderPlus, FolderTree, LayoutTemplate, Smartphone, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusPie } from "@/components/admin/dashboard-charts";
import { GenerationsArea } from "@/components/admin/dashboard/generations-chart";
import { MiniStat, ModuleBars, StatStrip, StatusList, Tile, TopCategories, type StatusItem } from "@/components/admin/dashboard/tiles";
import { ActionBadge } from "@/components/admin/status-badges";
import { NotConfigured } from "@/components/admin/empty-state";
import { requireSession } from "@/lib/auth";
import { serverEnv } from "@/lib/env";
import { adminClient } from "@/lib/supabase/admin";
import { getAiFeatures, getCategories, getCounts, getModules, getSettings, getTemplateCounts } from "@/lib/data";
import { deviceTotals, generationsPerDay, isMongoConfigured } from "@/lib/mongo";
import type { AuditLog } from "@/lib/types";

export const metadata = { title: "Dashboard" };

async function backendStats() {
  if (!isMongoConfigured()) return null;
  try {
    const [totals, series] = await Promise.all([deviceTotals(), generationsPerDay(14)]);
    return { totals, series };
  } catch {
    return "error" as const;
  }
}

function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d ago` : new Date(iso).toLocaleDateString();
}

export default async function DashboardPage() {
  const session = await requireSession();
  const [counts, modules, categories, tplCounts, backend, activity, ai, settings] = await Promise.all([
    getCounts(),
    getModules(),
    getCategories(),
    getTemplateCounts(),
    backendStats(),
    adminClient().from("audit_logs").select("*").order("created_at", { ascending: false }).limit(7),
    getAiFeatures(),
    getSettings(),
  ]);

  const modName = new Map(modules.map((m) => [m.key, m.name]));
  const byModule = modules
    .map((m) => {
      const ids = categories.filter((c) => c.module_key === m.key).map((c) => c.id);
      const total = ids.reduce((n, id) => n + (tplCounts[id]?.total ?? 0), 0);
      const published = ids.reduce((n, id) => n + (tplCounts[id]?.published ?? 0), 0);
      return { name: m.name, published, draft: total - published };
    })
    .filter((m) => m.published + m.draft > 0)
    .sort((a, b) => b.published + b.draft - (a.published + a.draft));

  const topCategories = categories
    .filter((c) => !c.is_group && (tplCounts[c.id]?.total ?? 0) > 0)
    .map((c) => ({ id: c.id, name: c.name, module: modName.get(c.module_key) ?? c.module_key, total: tplCounts[c.id].total, published: tplCounts[c.id].published, preview: c.image_path ?? tplCounts[c.id].preview }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  const emptyCategories = categories.filter((c) => !c.is_group && !(tplCounts[c.id]?.total ?? 0)).length;

  const setting = (key: string) => settings.find((s) => s.key === key)?.value;
  const maintenance = setting("app.maintenance_mode") === true;
  const welcome = Number(setting("credits.welcome_tokens"));
  const enabledAi = ai.features.filter((f) => f.is_enabled).length;

  const live = backend && backend !== "error" ? backend : null;
  const devices = live ? live.totals.devices.toLocaleString() : "–";
  const tokens = live ? live.totals.tokens.toLocaleString() : "–";
  const backendHint = backend === "error" ? "backend unreachable" : backend ? undefined : "backend not connected";

  const series = live?.series ?? [];
  const genTotal = series.reduce((n, d) => n + d.count, 0);
  const peak = series.reduce((best, d) => (d.count > best.count ? d : best), { day: "", count: 0 });

  const status: StatusItem[] = [
    { label: "Content database", detail: `${counts.categories} categories, ${counts.templates} templates`, state: "ok" },
    serverEnv.catalogApiKey
      ? { label: "App catalog API", detail: "/api/v1 is enabled", state: "ok" }
      : { label: "App catalog API", detail: "Set CATALOG_API_KEY to enable /api/v1", state: "off", href: "/app" },
    backend === "error"
      ? { label: "Backend data (devices, tokens)", detail: "Configured, but it could not be reached", state: "warn" }
      : backend
        ? { label: "Backend data (devices, tokens)", detail: "Connected", state: "ok" }
        : { label: "Backend data (devices, tokens)", detail: "Not connected: set BRIDGE_URL or MONGODB_URI", state: "off" },
    maintenance
      ? { label: "Maintenance mode", detail: "On: users see the maintenance message", state: "warn", href: "/settings" }
      : { label: "Maintenance mode", detail: "Off: the app is available", state: "ok" },
    enabledAi === ai.features.length
      ? { label: "AI features", detail: `${enabledAi} of ${ai.features.length} enabled`, state: "ok", href: "/ai-config" }
      : { label: "AI features", detail: `${ai.features.length - enabledAi} of ${ai.features.length} disabled`, state: "warn", href: "/ai-config" },
    ...(counts.drafts ? [{ label: "Draft templates", detail: `${counts.drafts} not visible in the app yet`, state: "off" as const, href: "/templates" }] : []),
    ...(emptyCategories ? [{ label: "Empty categories", detail: `${emptyCategories} without any template`, state: "off" as const, href: "/categories" }] : []),
  ];
  const attention = status.filter((s) => s.state === "warn").length;

  const empty = counts.categories === 0;
  const name = session.profile.full_name?.split(" ")[0] ?? "there";
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const livePct = counts.templates ? Math.round((counts.publishedTemplates / counts.templates) * 100) : 0;

  return (
    <>
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="eyebrow">{today}</p>
          <h1 className="mt-1 text-[22px] leading-tight font-semibold tracking-tight sm:text-2xl">Welcome back, {name}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium ${attention ? "border-warning/30 bg-warning/10 text-warning" : "border-success/30 bg-success/10 text-success"}`}>
              <span className={`size-1.5 rounded-full ${attention ? "bg-warning" : "bg-success"}`} />
              {attention ? `${attention} ${attention > 1 ? "items need" : "item needs"} attention` : "All systems normal"}
            </span>
            The content and activity behind the AI Photography app.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button nativeButton={false} render={<Link href="/categories" />}>
            <FolderPlus className="size-4" /> New category
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/templates" />}>
            <LayoutTemplate className="size-4" /> Templates
          </Button>
          <Button variant="outline" nativeButton={false} render={<Link href="/media" />}>
            <Upload className="size-4" /> Upload media
          </Button>
        </div>
      </div>

      {empty && (
        <div className="mb-6">
          <NotConfigured title="No content yet">
            <p>
              The database is empty. Import the existing app catalog (categories, templates, prompts, colours and preview paths) from the reference project, or create a category in{" "}
              <Link href="/categories" className="underline">Categories</Link>. Import: <code className="rounded bg-muted px-1.5 py-0.5 text-xs">npm run import:reference</code> (read-only on the reference project, safe to re-run).
            </p>
          </NotConfigured>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Headline numbers */}
        <div className="lg:col-span-12">
          <StatStrip
            stats={[
              { label: "Live templates", value: counts.publishedTemplates, hint: `of ${counts.templates} in total`, icon: LayoutTemplate, tone: "success", href: "/templates" },
              { label: "Categories", value: counts.categories, hint: `${counts.media} media files`, icon: FolderTree, href: "/categories" },
              { label: "Drafts", value: counts.drafts, hint: counts.drafts ? "not visible in the app" : "nothing waiting", icon: Sparkles, tone: "warning", href: "/templates" },
              { label: "Devices", value: devices, hint: backendHint ?? "registered installs", icon: Smartphone, tone: "neutral", href: "/users" },
              { label: "Tokens", value: tokens, hint: backendHint ?? "across all devices", icon: Coins, tone: "neutral", href: "/credits" },
            ]}
          />
        </div>

        {/* Content */}
        <Tile className="lg:col-span-8" title="Content by type" description="Live templates out of all templates in each content type" href="/templates" hrefLabel="All templates">
          {byModule.length ? (
            <>
              <ModuleBars rows={byModule} />
              <div className="mt-4 flex gap-5 border-t pt-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--chart-1)" />Published</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--chart-3)/50" />Draft</span>
              </div>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">No templates yet.</p>
          )}
        </Tile>

        <Tile className="lg:col-span-4" title="Publishing" description="Share of templates visible in the app">
          {counts.templates ? (
            <>
              <div className="relative">
                <StatusPie data={[{ name: "Published", value: counts.publishedTemplates }, { name: "Draft", value: counts.drafts }]} />
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="tabular text-2xl font-semibold tracking-tight">{livePct}%</span>
                  <span className="text-[11px] text-muted-foreground">live</span>
                </div>
              </div>
              <div className="mt-1 flex justify-center gap-5 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--chart-1)" />Published {counts.publishedTemplates}</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-(--chart-3)" />Draft {counts.drafts}</span>
              </div>
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">No templates yet.</p>
          )}
        </Tile>

        {/* Generations + system */}
        <Tile className="lg:col-span-8" title="Generations, last 14 days" description="Hairstyle and beard generations recorded by the backend" href="/history" hrefLabel="History">
          {live ? (
            <>
              <div className="mb-3 grid grid-cols-3 gap-4">
                <MiniStat label="Total" value={genTotal.toLocaleString()} hint="14 days" />
                <MiniStat label="Daily average" value={series.length ? (genTotal / series.length).toFixed(1) : "0"} />
                <MiniStat label="Busiest day" value={peak.count.toLocaleString()} hint={peak.day ? peak.day.slice(5) : undefined} />
              </div>
              <GenerationsArea data={series} />
            </>
          ) : (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {backend === "error" ? "The backend database could not be reached." : "Connect the backend (BRIDGE_URL, or MONGODB_URI) to see generations and device stats."}
            </p>
          )}
        </Tile>

        <Tile className="lg:col-span-4" title="System status" description="What the panel can check right now">
          <StatusList items={status} />
        </Tile>

        {/* Bottom row */}
        <Tile className="lg:col-span-4" title="Tokens and costs" description="What users spend per generation" href="/credits" hrefLabel="Manage">
          <div className="grid grid-cols-2 gap-4 border-b pb-4">
            <MiniStat label="In circulation" value={tokens} hint={backendHint} />
            <MiniStat label="Welcome tokens" value={Number.isFinite(welcome) ? welcome : "–"} hint="per new device" />
          </div>
          <ul className="mt-3 divide-y">
            {ai.features.map((f) => (
              <li key={f.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className={`size-1.5 shrink-0 rounded-full ${f.is_enabled ? "bg-success" : "bg-muted-foreground/40"}`} />
                  <span className="truncate">{f.name}</span>
                </span>
                <span className="tabular shrink-0 font-medium">{f.token_cost}<span className="ml-1 text-xs font-normal text-muted-foreground">{f.token_cost === 1 ? "token" : "tokens"}</span></span>
              </li>
            ))}
            {!ai.features.length && <li className="py-2 text-sm text-muted-foreground">No AI features configured.</li>}
          </ul>
        </Tile>

        <Tile className="lg:col-span-4" title="Biggest categories" description="By number of templates" href="/categories" hrefLabel="All">
          {topCategories.length ? <TopCategories rows={topCategories} /> : <p className="py-8 text-center text-sm text-muted-foreground">No categories with templates yet.</p>}
        </Tile>

        <Tile className="lg:col-span-4" title="Recent activity" description="Latest changes by admins" href="/audit" hrefLabel="View all">
          <ul className="space-y-3.5">
            {((activity.data ?? []) as AuditLog[]).map((a) => (
              <li key={a.id} className="flex items-start gap-3 text-sm">
                <ActionBadge action={a.action} />
                <div className="min-w-0">
                  <p className="line-clamp-2 leading-snug">{a.summary ?? `${a.action} ${a.entity}`}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {a.actor_email?.split("@")[0] ?? "system"} · {ago(a.created_at)}
                  </p>
                </div>
              </li>
            ))}
            {!activity.data?.length && <li className="text-sm text-muted-foreground">Nothing yet.</li>}
          </ul>
        </Tile>
      </div>
    </>
  );
}
