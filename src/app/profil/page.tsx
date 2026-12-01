import { currentUser } from "@/data/fakeData";
import { Card, LeagueBadge, PageTitle } from "@/components/ui";
import { formatCompact, formatNumber } from "@/lib/format";

export default function ProfilPage() {
  const u = currentUser;
  const progress = Math.round((u.xp / u.xpNextLeague) * 100);

  const stats = [
    { label: "Vues totales", value: formatCompact(u.totalViews) },
    { label: "Meilleur clip", value: formatCompact(u.bestClipViews) },
    { label: "Clips comptés", value: formatNumber(u.clipsCounted) },
  ];

  return (
    <>
      <PageTitle title="Mon profil" />

      {/* Carte d'en-tête violette */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 to-fuchsia-500 p-6 text-white shadow-lg shadow-violet-500/20">
        <div className="absolute -top-10 -right-10 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative flex items-center gap-4">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white/20 text-4xl ring-4 ring-white/30">
            {u.avatar}
          </div>
          <div>
            <p className="text-sm text-white/70">Clippeur</p>
            <h2 className="text-2xl font-bold">@{u.pseudo}</h2>
            <span className="mt-1 inline-block rounded-full bg-white/20 px-3 py-0.5 text-xs font-semibold">
              Ligue {u.league}
            </span>
          </div>
        </div>
      </div>

      {/* Les 3 statistiques */}
      <div className="mt-4 grid grid-cols-3 gap-3">
        {stats.map((s) => (
          <Card key={s.label} className="!p-4 text-center">
            <p className="text-xl font-bold text-violet-600 dark:text-violet-400">{s.value}</p>
            <p className="mt-1 text-[11px] leading-tight text-zinc-500 dark:text-zinc-400">{s.label}</p>
          </Card>
        ))}
      </div>

      {/* Ligue et XP */}
      <Card className="mt-4">
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Ma ligue</h3>
          <LeagueBadge league={u.league} />
        </div>
        <div className="mt-4 flex items-end justify-between text-sm">
          <span className="text-2xl font-bold">
            {formatNumber(u.xp)} <span className="text-sm font-medium text-zinc-500">XP</span>
          </span>
          <span className="text-zinc-500 dark:text-zinc-400">
            {formatNumber(u.xpNextLeague)} XP pour {u.nextLeague}
          </span>
        </div>
        {/* Barre de progression */}
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-violet-100 dark:bg-violet-500/15">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{progress}% vers la ligue suivante</p>
      </Card>
    </>
  );
}
