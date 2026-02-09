export const dashboardNavItems = [
  { label: "Dashboard", href: "/dashboard", tag: "Core", icon: "home" },
  { label: "Cursos", href: "/dashboard/cursos", tag: "Acad", icon: "book" },
  {
    label: "Disciplinas",
    href: "/dashboard/disciplinas",
    tag: "Acad",
    icon: "bookmark",
  },
  { label: "Turmas", href: "/dashboard/turmas", tag: "Acad", icon: "users" },
  { label: "Aulas", href: "/dashboard/aulas", tag: "Acad", icon: "calendar" },
  { label: "Estoque", href: "/dashboard/estoque", tag: "Stock", icon: "box" },
  {
    label: "Laboratórios",
    href: "/dashboard/laboratorios",
    tag: "Labs",
    icon: "flask",
  },
  {
    label: "Professores",
    href: "/dashboard/professores",
    tag: "People",
    icon: "user",
  },
  { label: "Equipe", href: "/dashboard/tecnicos", tag: "People", icon: "users" },
  { label: "Perfil", href: "/dashboard/perfil", tag: "Me", icon: "user" },
] as const;

export type DashboardNavItem = (typeof dashboardNavItems)[number];
export type DashboardNavIcon = DashboardNavItem["icon"];

