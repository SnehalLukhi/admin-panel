import { PageHeader } from "@/components/admin/page-header";
import { HomeSlotManager } from "@/components/admin/home-slot-manager";
import { requireSession } from "@/lib/auth";
import { getHomeSlots } from "@/lib/data";
import { can, type Role } from "@/lib/permissions";

export const metadata = { title: "Home screen" };

export default async function HomeScreenPage() {
  const session = await requireSession();
  const role = session.profile.role as Role;
  return (
    <>
      <PageHeader title="Home screen" description="Images and videos with headers and descriptions for the home, intro and premium screens. Drag to reorder inside each group. For the top carousel, use the Top Carousel module." />
      <HomeSlotManager slots={await getHomeSlots()} canWrite={can(role, "content:write")} canDelete={can(role, "content:delete")} />
    </>
  );
}
