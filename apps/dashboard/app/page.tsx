import { redirect } from "next/navigation";
import { Suspense } from "react";
import { requireSession } from "@/lib/session";

async function RoleRouter(): Promise<React.ReactNode> {
  const { user } = await requireSession();
  if (user.role === "ADMIN") {
    redirect("/overview");
  }
  redirect("/portal");
}

export default function DashboardRootPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center p-8 text-muted-foreground">
          Loading workspace…
        </main>
      }
    >
      <RoleRouter />
    </Suspense>
  );
}
