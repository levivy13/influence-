// ⚠️ FAUSSES DONNÉES — elles seront remplacées par une vraie base de données plus tard.

export type League = "Non classé" | "Bronze" | "Argent" | "Or" | "Platine" | "Diamant";

export type Clipper = {
  pseudo: string;
  league: League;
  views: number;
  likes: number;
};

// L'utilisateur connecté (moi)
export const currentUser = {
  pseudo: "LeoClips",
  avatar: "🎬",
  league: "Platine" as League,
  xp: 2450,
  xpNextLeague: 4000, // XP nécessaires pour passer Diamant
  nextLeague: "Diamant" as League,
  totalViews: 1_284_300,
  bestClipViews: 412_000,
  clipsCounted: 37,
  points: 320,
};

// 15 faux clippeurs, déjà triés du meilleur au moins bon
export const leaderboard: Clipper[] = [
  { pseudo: "NovaCut", league: "Diamant", views: 8_450_000, likes: 912_000 },
  { pseudo: "ClipKing", league: "Diamant", views: 6_120_000, likes: 640_500 },
  { pseudo: "Mélo.edit", league: "Diamant", views: 4_870_000, likes: 498_200 },
  { pseudo: "ZapZap", league: "Platine", views: 3_210_000, likes: 301_000 },
  { pseudo: "Shorty", league: "Platine", views: 2_760_000, likes: 255_400 },
  { pseudo: "Kaïros", league: "Platine", views: 2_105_000, likes: 198_700 },
  { pseudo: "LeoClips", league: "Platine", views: 1_284_300, likes: 121_900 },
  { pseudo: "Inès_vfx", league: "Or", views: 980_000, likes: 87_300 },
  { pseudo: "Tiktokeur91", league: "Or", views: 845_000, likes: 70_100 },
  { pseudo: "Rafale", league: "Or", views: 612_000, likes: 54_800 },
  { pseudo: "Pixou", league: "Argent", views: 401_000, likes: 33_200 },
  { pseudo: "Snipz", league: "Argent", views: 288_000, likes: 21_900 },
  { pseudo: "Lunaa", league: "Bronze", views: 154_000, likes: 11_400 },
  { pseudo: "MaxCuts", league: "Bronze", views: 89_000, likes: 6_700 },
  { pseudo: "Débutant42", league: "Non classé", views: 12_400, likes: 900 },
];

export const chests = [
  { name: "Coffre Normal", price: 100, emoji: "📦", description: "Une récompense surprise classique." },
  { name: "Coffre Premium", price: 240, emoji: "💎", description: "De meilleures chances d'objets rares." },
  { name: "Coffre Galerie", price: 150, emoji: "🖼️", description: "Débloque un fond ou un cadre de profil." },
];

// Le nom du créateur dont on publie les extraits (à changer plus tard)
export const creatorName = "LenaLive";
