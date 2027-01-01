import { clsx } from "clsx";

export type MobileTab = "home" | "filters" | "view" | "history" | "favorites";

type Props = {
  active: MobileTab | null;
  favoritesCount: number;
  historyCount: number;
  filtersActive: boolean;
  view: "grid" | "list";
  onHome: () => void;
  onFilters: () => void;
  onToggleView: () => void;
  onHistory: () => void;
  onFavorites: () => void;
};

function Icon({ name }: { name: MobileTab }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-[22px] w-[22px]",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (name === "home")
    return (
      <svg {...common}>
        <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z" />
      </svg>
    );
  if (name === "filters")
    return (
      <svg {...common}>
        <path d="M4 7h16M7 12h10M10 17h4" />
      </svg>
    );
  if (name === "view")
    return (
      <svg {...common}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    );
  if (name === "history")
    return (
      <svg {...common}>
        <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
        <path d="M3.5 4.5V9H8" />
        <path d="M12 8v4.5l3 1.8" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M12 3.6l2.6 5.3 5.9.9-4.2 4.1 1 5.9-5.3-2.8-5.3 2.8 1-5.9L3.5 9.8l5.9-.9z" />
    </svg>
  );
}

/**
 * Barra di navigazione inferiore (pattern Material/Android): rende raggiungibili
 * col pollice home, filtri, vista, cronologia e preferiti su smartphone e tablet.
 */
export default function MobileNav({
  active,
  favoritesCount,
  historyCount,
  filtersActive,
  view,
  onHome,
  onFilters,
  onToggleView,
  onHistory,
  onFavorites,
}: Props) {
  const items: { id: MobileTab; label: string; onClick: () => void; dot?: boolean; badge?: number }[] = [
    { id: "home", label: "Home", onClick: onHome },
    { id: "filters", label: "Filtri", onClick: onFilters, dot: filtersActive },
    { id: "view", label: view === "grid" ? "Elenco" : "Griglia", onClick: onToggleView },
    { id: "history", label: "Cronologia", onClick: onHistory, badge: historyCount },
    { id: "favorites", label: "Preferiti", onClick: onFavorites, badge: favoritesCount },
  ];

  return (
    <nav
      aria-label="Navigazione principale"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/8 bg-ink-950/92 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-1.5 pt-1.5">
        {items.map((it) => {
          const isActive = active === it.id;
          return (
            <button
              key={it.id}
              onClick={it.onClick}
              aria-pressed={isActive}
              className={clsx(
                "ring-focus relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-[10.5px] font-semibold transition",
                isActive ? "text-gold-200" : "text-slate-400 active:bg-white/6",
              )}
            >
              <span className="relative">
                <Icon name={it.id} />
                {it.dot && (
                  <span className="absolute -right-1.5 -top-1 h-2 w-2 rounded-full bg-gold-400 ring-2 ring-ink-950" />
                )}
                {it.badge !== undefined && it.badge > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-gold-400 px-1 font-mono text-[9px] font-bold text-ink-950">
                    {it.badge > 99 ? "99+" : it.badge}
                  </span>
                )}
              </span>
              {it.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
