import { chests, currentUser } from "@/data/fakeData";
import { Card, PageTitle } from "@/components/ui";
import { formatNumber } from "@/lib/format";

export default function BoutiquePage() {
  return (
    <>
      <PageTitle title="Boutique" subtitle="Échange tes points contre des coffres" />

      {/* Points disponibles */}
      <div className="flex items-center justify-between rounded-3xl bg-gradient-to-br from-violet-600 to-fuchsia-500 p-6 text-white shadow-lg shadow-violet-500/20">
        <div>
          <p className="text-sm text-white/75">Mes points disponibles</p>
          <p className="mt-1 text-4xl font-bold">{formatNumber(currentUser.points)}</p>
        </div>
        <div className="text-5xl">🪙</div>
      </div>

      {/* Les coffres (pas encore cliquables) */}
      <h2 className="mt-6 mb-3 font-semibold">Coffres</h2>
      <div className="space-y-3">
        {chests.map((chest) => {
          const affordable = currentUser.points >= chest.price;
          return (
            <Card key={chest.name} className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-violet-100 text-3xl dark:bg-violet-500/15">
                {chest.emoji}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">{chest.name}</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{chest.description}</p>
              </div>
              <button
                disabled
                title="Bientôt disponible"
                className={`shrink-0 cursor-not-allowed rounded-full px-4 py-2 text-sm font-bold ${
                  affordable ? "bg-violet-600 text-white opacity-60" : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800"
                }`}
              >
                {chest.price} pts
              </button>
            </Card>
          );
        })}
      </div>
      <p className="mt-4 text-center text-xs text-zinc-400">L&apos;ouverture des coffres arrive bientôt ✨</p>
    </>
  );
}
