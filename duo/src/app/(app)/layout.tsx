import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { loadMe } from "@/lib/me";
import { AppProvider } from "@/components/AppProvider";
import { Shell } from "@/components/Shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!user.householdId) redirect("/onboarding");
  const me = await loadMe(user);
  return (
    <AppProvider me={me}>
      <Shell>{children}</Shell>
    </AppProvider>
  );
}
