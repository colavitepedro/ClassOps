const navItems = [
  { label: "Visão geral", tag: "Overview" },
  { label: "Aulas", tag: "Classes" },
  { label: "Estoque", tag: "Inventory" },
  { label: "Usuários", tag: "People" },
  { label: "Processos", tag: "Ops" },
];

export function Sidebar() {
  return (
    <aside className="hidden w-72 flex-col border-r border-[color:var(--color-border)] bg-[color:var(--color-surface)] px-6 py-8 shadow-[0_20px_50px_rgba(0,0,0,0.1)] lg:flex">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.4em] text-[color:var(--color-muted)]">
            ClassOps
          </p>
          <h2 className="mt-1 text-xl font-semibold text-[color:var(--color-fg)]">Control Suite</h2>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-full border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-xs font-semibold">
          CO
        </div>
      </div>

      <nav className="mt-10 flex flex-1 flex-col gap-2">
        {navItems.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between rounded-[var(--radius-lg)] border border-transparent px-4 py-3 text-sm font-medium text-[color:var(--color-fg)] transition hover:border-[color:var(--color-border)] hover:bg-[color:var(--color-surface-muted)]"
          >
            <span>{item.label}</span>
            <span className="rounded-full border border-[color:var(--color-border)] px-2 py-0.5 text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-muted)]">
              {item.tag}
            </span>
          </div>
        ))}
      </nav>

      <div className="rounded-[var(--radius-xl)] border border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] p-4 text-sm">
        <p className="text-[color:var(--color-fg)]">Status operacional: estável</p>
        <p className="mt-2 text-xs text-[color:var(--color-muted)]">SLA acadêmico em 98,4%</p>
      </div>
    </aside>
  );
}
