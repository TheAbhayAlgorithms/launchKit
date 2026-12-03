import { redirect } from "next/navigation";
import { requireVerifiedUser } from "@/lib/auth-guards";
import { listUserOrganizations } from "@/features/organizations/queries";

export default async function AppIndexPage() {
  const { session } = await requireVerifiedUser();
  const orgs = await listUserOrganizations();

  if (orgs.length === 0) {
    redirect("/onboarding");
  }

  const active =
    orgs.find((o) => o.id === session.activeOrganizationId) ?? orgs[0]!;

  redirect(`/app/${active.slug}`);
}
