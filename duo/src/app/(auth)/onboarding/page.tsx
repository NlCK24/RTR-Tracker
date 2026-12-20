import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { Onboarding } from "./Onboarding";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const user = await currentUser();
  if (!user) redirect("/login?next=/onboarding");
  if (user.householdId) redirect("/calendar");
  return <Onboarding name={user.name} code={(await searchParams).code ?? ""} />;
}
