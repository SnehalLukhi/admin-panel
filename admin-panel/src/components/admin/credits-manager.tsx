"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { saveAiFeature } from "@/actions/config";
import type { AiFeature } from "@/lib/types";

type Format = "jpeg" | "png" | "webp" | "gif" | "avif";

function Row({ feature, canWrite }: { feature: AiFeature; canWrite: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cost, setCost] = useState(String(feature.token_cost));
  const dirty = Number(cost) !== feature.token_cost;
  return (
    <TableRow>
      <TableCell>
        <p className="font-medium">{feature.name}</p>
        <p className="font-mono text-xs text-muted-foreground">{feature.endpoint}</p>
      </TableCell>
      <TableCell className="w-40">
        <Input type="number" min={0} value={cost} disabled={!canWrite} onChange={(e) => setCost(e.target.value)} className="w-24" />
      </TableCell>
      <TableCell className="w-28 text-right">
        {canWrite && (
          <Button
            size="sm"
            disabled={!dirty || pending || cost === ""}
            onClick={() =>
              start(async () => {
                const res = await saveAiFeature({ ...feature, allowed_formats: feature.allowed_formats as Format[], token_cost: Number(cost) });
                if (!res.ok) return void toast.error(res.error);
                toast.success(`${feature.name} now costs ${cost} token(s)`);
                router.refresh();
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />} Save
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}

export function CreditsManager({ features, canWrite }: { features: AiFeature[]; canWrite: boolean }) {
  return (
    <div className="glass overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Generation feature</TableHead>
            <TableHead>Tokens per use</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {features.map((f) => (
            <Row key={f.key} feature={f} canWrite={canWrite} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
