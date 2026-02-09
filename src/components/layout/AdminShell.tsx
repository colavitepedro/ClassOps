import type { User } from "@supabase/supabase-js";

import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminTopbar } from "@/components/layout/AdminTopbar";

interface AdminShellProps {
  children: React.ReactNode;
  user: User;
  tecnicoNome: string;
  isAdmin: boolean;
}

export function AdminShell({ children, user, tecnicoNome, isAdmin }: AdminShellProps) {
  return (
    <div className="min-h-screen">
      <div className="relative min-h-screen">
        {/* Mobile drawer state */}
        <input id="dashboard-drawer" type="checkbox" className="peer/drawer sr-only" />

        {/* Desktop collapsed state */}
        <input id="dashboard-collapse" type="checkbox" className="peer/collapse sr-only" />

        <label
          htmlFor="dashboard-drawer"
          aria-label="Fechar menu"
          className="fixed inset-0 z-30 hidden bg-black/40 peer-checked/drawer:block lg:hidden"
        />

        <AdminSidebar tecnicoNome={tecnicoNome} isAdmin={isAdmin} />

        <div className="min-h-screen transition-[padding] duration-200 ease-out lg:pl-72 lg:peer-checked/collapse:pl-20">
          <AdminTopbar user={user} tecnicoNome={tecnicoNome} isAdmin={isAdmin} />
          <main className="flex-1 px-4 pb-10 pt-6 sm:px-6 md:px-10 md:pt-8">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
