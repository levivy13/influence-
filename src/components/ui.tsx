// Petits éléments visuels réutilisés sur plusieurs pages.
import type { League } from "@/data/fakeData";

// Une "carte" blanche aux coins bien arrondis
export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 dark:bg-[#1a1724] dark:ring-white/10 ${className}`}>
      {children}
    </div>
  );
}

// Titre de page
export function PageTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-5">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>}
    </header>
  );
}

// Couleur de chaque ligue
const leagueStyles: Record<League, string> = {
  "Non classé": "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  Bronze: "bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300",
  Argent: "bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-200",
  Or: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  Platine: "bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300",
  Diamant: "bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
};

export function LeagueBadge({ league }: { league: League }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${leagueStyles[league]}`}>
      {league}
    </span>
  );
}

// Avatar rond avec les initiales du pseudo
export function Avatar({ name, size = "h-10 w-10 text-sm" }: { name: string; size?: string }) {
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 font-bold text-white ${size}`}>
      {name.slice(0, 2).toUpperCase()}
    </div>
  );
}
