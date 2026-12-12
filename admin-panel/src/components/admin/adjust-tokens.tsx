"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Coins, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/admin/field";
import { adjustDeviceTokens } from "@/actions/devices";

export function AdjustTokens({ deviceId, balance }: { deviceId: string; balance: number | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");

  function submit() {
    start(async () => {
      const res = await adjustDeviceTokens({ device_id: deviceId, delta: Number(delta), reason });
      if (!res.ok) return void toast.error(res.error);
      toast.success(`New balance: ${res.data.balance}`);
      setOpen(false);
      setDelta("");
      setReason("");
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Coins /> Adjust
      </Button>
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adjust tokens</DialogTitle>
            <DialogDescription>
              Device <code className="break-all">{deviceId}</code> currently has {balance ?? 0} tokens. Use a negative number to remove tokens. Every change is audit-logged.
            </DialogDescription>
          </DialogHeader>
          <Field label="Tokens to add (or remove)" htmlFor="adj-delta">
            <Input id="adj-delta" type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="e.g. 25 or -10" autoFocus />
          </Field>
          <Field label="Reason" htmlFor="adj-reason" help="Recorded in the audit log.">
            <Input id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button onClick={submit} disabled={pending || !delta || Number(delta) === 0 || reason.trim().length < 3}>
              {pending && <Loader2 className="animate-spin" />} Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
