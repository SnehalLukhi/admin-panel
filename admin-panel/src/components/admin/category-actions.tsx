"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryForm } from "@/components/admin/category-form";
import { DeleteCategory } from "@/components/admin/category-manager";
import type { CategoryRow, ModuleRow } from "@/lib/types";

export function CategoryActions({ category, modules, allCategories, canWrite, canDelete }: { category: CategoryRow; modules: ModuleRow[]; allCategories: CategoryRow[]; canWrite: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [del, setDel] = useState(false);
  return (
    <>
      {canWrite && (
        <Button variant="outline" onClick={() => setEdit(true)}>
          <Pencil /> Edit category
        </Button>
      )}
      {canDelete && (
        <Button variant="outline" onClick={() => setDel(true)}>
          <Trash2 className="text-destructive" /> Delete
        </Button>
      )}
      <CategoryForm open={edit} onOpenChange={setEdit} category={category} modules={modules} allCategories={allCategories} />
      <DeleteCategory category={del ? category : null} onClose={() => setDel(false)} onDeleted={() => router.push(category.parent_id ? `/categories/${category.parent_id}` : `/modules/${category.module_key}`)} />
    </>
  );
}
