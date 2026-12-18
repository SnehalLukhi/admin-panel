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

/** With `deviceId`: adjust that row. Without it: a "Give tokens" button where any device id can be pasted. */
export function AdjustTokens({ deviceId: fixedId, balance }: { deviceId?: string; balance?: number | null }) {
  const [typedId, setTypedId] = useState("");
  const deviceId = fixedId ?? typedId.trim();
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
      setTypedId("");
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant={fixedId ? "outline" : "default"} onClick={() => setOpen(true)}>
        <Coins /> {fixedId ? "Adjust" : "Give tokens"}
      </Button>
      <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{fixedId ? "Adjust tokens" : "Give tokens to a device"}</DialogTitle>
            <DialogDescription>
              {fixedId ? (
                <>Device <code className="break-all">{fixedId}</code> currently has {balance ?? 0} tokens. </>
              ) : (
                <>The device must already have opened the app once. </>
              )}
              Use a negative number to remove tokens. Every change is audit-logged.
            </DialogDescription>
          </DialogHeader>
          {!fixedId && (
            <Field label="Device id" htmlFor="adj-device">
              <Input id="adj-device" value={typedId} onChange={(e) => setTypedId(e.target.value)} placeholder="paste the user's device id" autoFocus />
            </Field>
          )}
          <Field label="Tokens to add (or remove)" htmlFor="adj-delta">
            <Input id="adj-delta" type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="e.g. 25 or -10" autoFocus={!!fixedId} />
          </Field>
          <Field label="Reason" htmlFor="adj-reason" help="Recorded in the audit log.">
            <Input id="adj-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Cancel</Button>
            <Button onClick={submit} disabled={pending || !deviceId || !delta || Number(delta) === 0 || reason.trim().length < 3}>
              {pending && <Loader2 className="animate-spin" />} Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
