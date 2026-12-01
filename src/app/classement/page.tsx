import { currentUser, leaderboard } from "@/data/fakeData";
import { Avatar, Card, LeagueBadge, PageTitle } from "@/components/ui";
import { formatCompact } from "@/lib/format";

export default function ClassementPage() {
  const [first, ...others] = leaderboard;

  return (
    <>
      <PageTitle title="Classement" subtitle="Les meilleurs clippeurs du club ce mois-ci" />

      {/* Carte spéciale pour le n°1 */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 p-6 text-white shadow-lg shadow-violet-500/25">
        <div className="absolute -right-6 -bottom-8 text-[120px] leading-none opacity-15">🏆</div>
        <p className="text-sm font-semibold text-amber-200">👑 N°1 du classement</p>
        <div className="mt-3 flex items-center gap-4">
          <Avatar name={first.pseudo} size="h-16 w-16 text-xl ring-4 ring-amber-300" />
          <div>
            <h2 className="text-2xl font-bold">@{first.pseudo}</h2>
            <span className="text-sm text-white/80">Ligue {first.league}</span>
          </div>
        </div>
        <div className="relative mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-white/15 p-3">
            <p className="text-xs text-white/70">Vues</p>
            <p className="text-xl font-bold">{formatCompact(first.views)}</p>
          </div>
          <div className="rounded-2xl bg-white/15 p-3">
            <p className="text-xs text-white/70">Likes</p>
            <p className="text-xl font-bold">{formatCompact(first.likes)}</p>
          </div>
        </div>
      </div>

      {/* Le reste du classement */}
      <Card className="mt-4 !p-2">
        <ul className="divide-y divide-black/5 dark:divide-white/5">
          {others.map((c, i) => {
            const rank = i + 2;
            const isMe = c.pseudo === currentUser.pseudo;
            const medal = rank === 2 ? "🥈" : rank === 3 ? "🥉" : null;
            return (
              <li
                key={c.pseudo}
                className={`flex items-center gap-3 rounded-2xl px-3 py-3 ${isMe ? "bg-violet-50 ring-1 ring-violet-200 dark:bg-violet-500/10 dark:ring-violet-500/30" : ""}`}
              >
                <span className="w-7 text-center text-sm font-bold text-zinc-400">{medal ?? rank}</span>
                <Avatar name={c.pseudo} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {c.pseudo} {isMe && <span className="text-xs font-medium text-violet-600 dark:text-violet-400">(moi)</span>}
                  </p>
                  <LeagueBadge league={c.league} />
                </div>
                <div className="text-right text-sm">
                  <p className="font-bold">{formatCompact(c.views)} <span className="text-xs font-normal text-zinc-500">vues</span></p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">♥ {formatCompact(c.likes)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
