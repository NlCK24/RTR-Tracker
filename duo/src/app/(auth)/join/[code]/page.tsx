import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";

/** Shareable invite link: /join/ABC123 */
export default async function Join({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const user = await currentUser();
  const next = `/onboarding?code=${encodeURIComponent(code)}`;
  if (!user) redirect(`/signup?next=${encodeURIComponent(next)}`);
  if (user.householdId) redirect("/calendar");
  redirect(next);
}
