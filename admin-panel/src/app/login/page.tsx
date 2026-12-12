import { redirect } from "next/navigation";
import { Camera, ShieldCheck, SlidersHorizontal, Sparkles } from "lucide-react";
import { getSession } from "@/lib/auth";
import { isFullyConfigured } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

const POINTS = [
  { icon: Sparkles, title: "Content that goes live", text: "Categories, templates and styles you publish reach the app through the API." },
  { icon: SlidersHorizontal, title: "One place for configuration", text: "AI settings, credits, home screen and app behaviour." },
  { icon: ShieldCheck, title: "Roles and audit trail", text: "Every change is permission-checked and logged." },
];

export default async function LoginPage() {
  if (await getSession()) redirect("/");
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r p-12 lg:flex">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm shadow-primary/30">
            <Camera className="size-4.5" />
          </span>
          <span className="text-sm font-semibold tracking-tight">Photography · Global Admin</span>
        </div>
        <div className="max-w-md">
          <h2 className="text-3xl leading-tight font-semibold tracking-tight">Run the whole AI Photography app from one dashboard.</h2>
          <ul className="mt-10 space-y-6">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-3.5">
                <span className="glass flex size-9 shrink-0 items-center justify-center rounded-md border text-primary">
                  <p.icon className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{p.title}</span>
                  <span className="block text-[13px] text-muted-foreground">{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-muted-foreground">Authorised administrators only.</p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-[22rem]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-sm shadow-primary/30">
              <Camera className="size-4.5" />
            </span>
            <span className="text-sm font-semibold tracking-tight">Photography · Global Admin</span>
          </div>
          <div className="glass rounded-lg border p-7">
            <h1 className="text-xl font-semibold tracking-tight">Welcome back</h1>
            <p className="mt-1 mb-6 text-sm text-muted-foreground">Sign in with the admin account you were given.</p>
            {!isFullyConfigured() && (
              <p className="mb-4 rounded-md border border-warning/40 bg-warning/10 p-3 text-xs text-foreground">
                Supabase is not configured yet. Copy <code>.env.example</code> to <code>.env.local</code>, fill in the project URL, anon key and service-role key, then restart.
              </p>
            )}
            <LoginForm />
          </div>
        </div>
      </main>
    </div>
  );
}
