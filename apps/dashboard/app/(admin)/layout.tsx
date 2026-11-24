import { Suspense } from "react";
import AdminSidebar from "@/components/AdminSidebar";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background lg:flex-row">
      <Suspense
        fallback={
          <aside className="w-full shrink-0 border-b border-sidebar-border bg-sidebar p-4 lg:min-h-screen lg:w-64 lg:border-r lg:border-b-0 lg:p-6" />
        }
      >
        <AdminSidebar />
      </Suspense>
      <main className="min-w-0 flex-1 p-6 sm:p-10">{children}</main>
    </div>
  );
}
