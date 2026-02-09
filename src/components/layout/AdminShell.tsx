import type { User } from "@supabase/supabase-js";

import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { AdminTopbar } from "@/components/layout/AdminTopbar";

interface AdminShellProps {
  children: React.ReactNode;
  user: User;
  tecnicoNome: string;
}

export function AdminShell({ children, user, tecnicoNome }: AdminShellProps) {
  return (
    <div className="min-h-screen">
      <div className="flex min-h-screen">
        <AdminSidebar tecnicoNome={tecnicoNome} />
        <div className="flex min-h-screen flex-1 flex-col">
          <AdminTopbar user={user} tecnicoNome={tecnicoNome} />
          <main className="flex-1 px-6 pb-10 pt-8 md:px-10">{children}</main>
        </div>
      </div>
    </div>
  );
}
