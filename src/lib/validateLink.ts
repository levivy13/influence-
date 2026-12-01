export type Platform = "TikTok" | "Instagram" | "YouTube";

// Domaines acceptés pour chaque plateforme
const allowedDomains: Record<Platform, string[]> = {
  TikTok: ["tiktok.com"],
  Instagram: ["instagram.com"],
  YouTube: ["youtube.com", "youtu.be"],
};

// Renvoie la plateforme si le lien est valide, sinon null.
export function detectPlatform(link: string): Platform | null {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    return null; // ce n'est même pas un lien
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase();
  for (const platform of Object.keys(allowedDomains) as Platform[]) {
    for (const domain of allowedDomains[platform]) {
      // accepte "tiktok.com" mais aussi "www.tiktok.com", "vm.tiktok.com"…
      if (host === domain || host.endsWith("." + domain)) return platform;
    }
  }
  return null;
}
