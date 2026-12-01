"use client"; // page interactive (formulaire), elle tourne dans le navigateur

import { useState } from "react";
import { Card, PageTitle } from "@/components/ui";
import { creatorName } from "@/data/fakeData";
import { detectPlatform, type Platform } from "@/lib/validateLink";

type Clip = { id: number; url: string; platform: Platform; date: Date };

const platformStyle: Record<Platform, { color: string; emoji: string }> = {
  TikTok: { color: "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900", emoji: "🎵" },
  Instagram: { color: "bg-gradient-to-br from-pink-500 to-orange-400 text-white", emoji: "📸" },
  YouTube: { color: "bg-red-600 text-white", emoji: "▶️" },
};

export default function ClipsPage() {
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  // Les clips déposés sont gardés en mémoire : ils disparaissent si on recharge la page.
  const [clips, setClips] = useState<Clip[]>([]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); // empêche la page de se recharger
    setSuccess("");

    if (!link.trim()) {
      setError("Colle d'abord le lien de ta vidéo.");
      return;
    }
    const platform = detectPlatform(link);
    if (!platform) {
      setError("Ce lien n'est pas valide. Seuls les liens TikTok, Instagram ou YouTube sont acceptés.");
      return;
    }
    if (clips.some((c) => c.url === link.trim())) {
      setError("Tu as déjà déposé ce lien.");
      return;
    }

    setClips([{ id: Date.now(), url: link.trim(), platform, date: new Date() }, ...clips]);
    setLink("");
    setError("");
    setSuccess(`Clip ${platform} déposé ! Il sera vérifié bientôt.`);
  }

  return (
    <>
      <PageTitle title="Mes clips" subtitle="Dépose tes vidéos pour qu'elles soient comptées" />

      {/* Règles */}
      <Card className="bg-violet-50 !ring-violet-200 dark:!bg-violet-500/10 dark:!ring-violet-500/30">
        <h2 className="font-semibold text-violet-700 dark:text-violet-300">📌 Pour que ton clip compte</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          Publie ta vidéo sur TikTok, Instagram ou YouTube avec <strong>les deux hashtags</strong> :
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-violet-600 px-3 py-1 text-sm font-semibold text-white">#monclub</span>
          <span className="rounded-full bg-violet-600 px-3 py-1 text-sm font-semibold text-white">#{creatorName.toLowerCase()}</span>
        </div>
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
          Le 2ᵉ hashtag doit contenir le nom du créateur (ex. #{creatorName.toLowerCase()}, #{creatorName.toLowerCase()}clips…).
        </p>
      </Card>

      {/* Formulaire */}
      <Card className="mt-4">
        <form onSubmit={handleSubmit}>
          <label htmlFor="link" className="text-sm font-semibold">Lien de la vidéo</label>
          <input
            id="link"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://www.tiktok.com/@toi/video/…"
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setError("");
            }}
            className={`mt-2 w-full rounded-2xl border bg-zinc-50 px-4 py-3 text-base outline-none transition focus:bg-white focus:ring-4 dark:bg-zinc-900 dark:focus:bg-zinc-900 ${
              error
                ? "border-red-400 focus:ring-red-100 dark:focus:ring-red-500/20"
                : "border-zinc-200 focus:border-violet-500 focus:ring-violet-100 dark:border-zinc-700 dark:focus:ring-violet-500/20"
            }`}
          />
          {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">⚠️ {error}</p>}
          {success && <p className="mt-2 text-sm text-emerald-600 dark:text-emerald-400">✅ {success}</p>}
          <button
            type="submit"
            className="mt-4 w-full rounded-2xl bg-violet-600 py-3.5 font-bold text-white shadow-lg shadow-violet-500/25 transition hover:bg-violet-700 active:scale-[0.98]"
          >
            Déposer le lien
          </button>
        </form>
      </Card>

      {/* Liste des clips déposés */}
      <h2 className="mt-6 mb-3 font-semibold">Clips déposés ({clips.length})</h2>
      {clips.length === 0 ? (
        <Card className="text-center text-sm text-zinc-500 dark:text-zinc-400">
          <p className="text-3xl">🎬</p>
          <p className="mt-2">Aucun clip pour l&apos;instant. Dépose ton premier lien !</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {clips.map((clip) => (
            <li key={clip.id}>
              <Card className="flex items-center gap-3 !p-4">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-lg ${platformStyle[clip.platform].color}`}>
                  {platformStyle[clip.platform].emoji}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{clip.platform}</p>
                  <a href={clip.url} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-violet-600 hover:underline dark:text-violet-400">
                    {clip.url}
                  </a>
                </div>
                <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                  En attente
                </span>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
