"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field } from "@/components/admin/field";
import { SimpleSelect } from "@/components/admin/simple-select";
import { createAdminUser, resetAdminPassword, updateAdminUser } from "@/actions/admins";
import { ROLES } from "@/lib/permissions";
import type { AdminProfile } from "@/lib/types";

export function AdminsManager({ admins, currentUserId }: { admins: AdminProfile[]; currentUserId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ email: "", password: "", full_name: "", role: "editor" });
  const [reset, setReset] = useState<AdminProfile | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const roleOptions = ROLES.map((r) => ({ value: r.value, label: r.label }));
  const update = (id: string, patch: { role?: string; is_active?: boolean }) =>
    start(async () => {
      const res = await updateAdminUser(id, patch);
      if (!res.ok) toast.error(res.error);
      else toast.success("Updated");
      router.refresh();
    });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {ROLES.map((r) => (
          <div key={r.value} className="glass rounded-lg border p-4">
            <p className="font-semibold">{r.label}</p>
            <p className="mt-1 text-xs text-muted-foreground">{r.description}</p>
            <p className="tabular mt-3 text-xs font-medium text-primary">{admins.filter((a) => a.role === r.value).length} admin(s)</p>
          </div>
        ))}
      </div>

      <div className="flex justify-end">
        <Button onClick={() => setCreating(true)}><Plus /> New admin</Button>
      </div>

      <div className="glass overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Admin</TableHead>
              <TableHead className="w-44">Role</TableHead>
              <TableHead className="w-24">Active</TableHead>
              <TableHead className="hidden md:table-cell">Added</TableHead>
              <TableHead className="w-16" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {admins.map((a) => (
              <TableRow key={a.id}>
                <TableCell>
                  <p className="font-medium">{a.full_name || a.email}{a.id === currentUserId && <Badge variant="secondary" className="ml-2">You</Badge>}</p>
                  <p className="text-xs text-muted-foreground">{a.email}</p>
                </TableCell>
                <TableCell>
                  <SimpleSelect value={a.role} onChange={(v) => update(a.id, { role: v })} options={roleOptions} disabled={pending} />
                </TableCell>
                <TableCell>
                  <Switch checked={a.is_active} disabled={pending || a.id === currentUserId} onCheckedChange={(v) => update(a.id, { is_active: v })} />
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground md:table-cell">{new Date(a.created_at).toLocaleDateString()}</TableCell>
                <TableCell>
                  <Button variant="ghost" size="icon-sm" aria-label="Reset password" title="Reset password" onClick={() => { setReset(a); setNewPassword(""); }}><KeyRound /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={creating} onOpenChange={(o) => !pending && setCreating(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New admin</DialogTitle>
            <DialogDescription>Creates a confirmed account. Share the password through a secure channel; they can sign in immediately.</DialogDescription>
          </DialogHeader>
          <Field label="Email" htmlFor="a-email"><Input id="a-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label="Full name" htmlFor="a-name"><Input id="a-name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
          <Field label="Temporary password" htmlFor="a-pw" help="At least 10 characters."><Input id="a-pw" type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
          <Field label="Role"><SimpleSelect value={form.role} onChange={(v) => setForm({ ...form, role: v })} options={roleOptions} /></Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)} disabled={pending}>Cancel</Button>
            <Button
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await createAdminUser(form);
                  if (!res.ok) return void toast.error(res.error);
                  toast.success("Admin created");
                  setCreating(false);
                  setForm({ email: "", password: "", full_name: "", role: "editor" });
                  router.refresh();
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />} Create admin
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!reset} onOpenChange={(o) => !pending && !o && setReset(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset password</DialogTitle>
            <DialogDescription>Set a new password for {reset?.email}.</DialogDescription>
          </DialogHeader>
          <Field label="New password" htmlFor="r-pw" help="At least 10 characters."><Input id="r-pw" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} /></Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReset(null)} disabled={pending}>Cancel</Button>
            <Button
              disabled={pending || newPassword.length < 10}
              onClick={() =>
                start(async () => {
                  const res = await resetAdminPassword(reset!.id, newPassword);
                  if (!res.ok) return void toast.error(res.error);
                  toast.success("Password updated");
                  setReset(null);
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />} Update password
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
