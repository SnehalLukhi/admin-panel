import Link from "next/link";
import { ArrowUpRight, Coins, CreditCard, Users } from "lucide-react";
import { PageHeader } from "@/components/admin/page-header";
import { Callout, Panel } from "@/components/admin/layout-kit";
import { requireSession } from "@/lib/auth";

export const metadata = { title: "Subscriptions & payments" };

export default async function BillingPage() {
  await requireSession();
  return (
    <>
      <PageHeader title="Subscriptions & payments" description="Plans, purchases and transactions." />
      <div className="grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <div className="flex flex-col items-start gap-4">
            <span className="flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CreditCard className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Not supported by the existing backend</h2>
              <p className="mt-2 max-w-prose text-sm text-muted-foreground">
                The reference backend has no subscription, plan, purchase, receipt-verification or transaction code. Its only money-related data is the per-device token balance, a welcome grant, and a flat token cost per feature.
              </p>
              <p className="mt-2 max-w-prose text-sm text-muted-foreground">
                If the Android app sells coins or subscriptions through Google Play Billing, that logic lives in the app and is not visible from the backend, so nothing can be shown or managed here yet.
              </p>
            </div>
          </div>
        </Panel>
        <div className="grid content-start gap-4 lg:col-span-2">
          <Link href="/credits" className="glass group flex items-center gap-3 rounded-lg border p-4 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-(--shadow-pop)">
            <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Coins className="size-4" /></span>
            <span className="flex-1"><span className="block text-sm font-semibold">Tokens & costs</span><span className="block text-xs text-muted-foreground">Welcome tokens and generation prices</span></span>
            <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
          <Link href="/users" className="glass group flex items-center gap-3 rounded-lg border p-4 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-(--shadow-pop)">
            <span className="flex size-9 items-center justify-center rounded-md bg-primary/10 text-primary"><Users className="size-4" /></span>
            <span className="flex-1"><span className="block text-sm font-semibold">Users & devices</span><span className="block text-xs text-muted-foreground">Token balance per device</span></span>
            <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </Link>
          <Callout title="When this can be added">Once the app and backend share a purchase-verification endpoint, plans and transactions can be listed here.</Callout>
        </div>
      </div>
    </>
  );
}
