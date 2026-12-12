"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TemplateForm } from "@/components/admin/template-form";
import type { CategoryRow, ModuleRow } from "@/lib/types";

export function NewTemplateButton({ categories, modules }: { categories: CategoryRow[]; modules: ModuleRow[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={categories.length === 0}>
        <Plus /> New template
      </Button>
      <TemplateForm open={open} onOpenChange={setOpen} template={null} categories={categories} modules={modules} />
    </>
  );
}
