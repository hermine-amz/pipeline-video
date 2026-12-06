/** Formats d'image de la vidéo, avec les réseaux où chacun s'affiche le mieux. */
export type Cadrage = {
  id: "9:16" | "4:5" | "1:1" | "16:9";
  l: number;
  h: number;
  reseaux: string;
  /** Pixels de texte par point de « taille » : garde des sous-titres lisibles quelle que soit la forme. */
  echelle: number;
};

export const CADRAGES: Cadrage[] = [
  { id: "9:16", l: 1080, h: 1920, reseaux: "TikTok, Reels Instagram, Shorts YouTube, Statuts WhatsApp, Snapchat", echelle: 19.2 },
  { id: "4:5", l: 1080, h: 1350, reseaux: "Fil Instagram et Facebook (prend plus de place qu'un carré)", echelle: 16 },
  { id: "1:1", l: 1080, h: 1080, reseaux: "Fil Instagram, Facebook, LinkedIn, X", echelle: 15 },
  { id: "16:9", l: 1920, h: 1080, reseaux: "YouTube, LinkedIn, Facebook, site web, présentations", echelle: 12 },
];
