import { AdminShell } from "@/components/layout/AdminShell";
import { requireTecnico } from "@/lib/auth";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireTecnico();

  return (
    <AdminShell
      user={session.user}
      tecnicoNome={session.tecnico.nome_tec}
      isAdmin={session.tecnico.is_admin}
    >
      {children}
    </AdminShell>
  );
}
