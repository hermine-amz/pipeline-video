import type { Cadrage } from "./cadrages";
import type { Mot, Resultat } from "./voix";

export type Forme = "reels" | "karaoke" | "classique" | "minimal";
export type Position = "haut" | "milieu" | "bas";

export type Style = {
  forme: Forme;
  position: Position;
  motsParLigne: number;
  couleur: string; // couleur du mot actif / déjà prononcé
  majuscules: boolean;
  taille: number; // en % de la hauteur de la vidéo (aperçu) ; converti en points pour l'ASS
};

export const FORMES: { id: Forme; nom: string; detail: string; defaut: Partial<Style> }[] = [
  { id: "reels", nom: "Reels", detail: "Gros, gras, le mot dit s'allume", defaut: { motsParLigne: 3, majuscules: true, taille: 5 } },
  { id: "karaoke", nom: "Karaoké", detail: "Les mots se colorent au fil de la voix", defaut: { motsParLigne: 5, majuscules: false, taille: 4.2 } },
  { id: "classique", nom: "Classique", detail: "Texte blanc sur bandeau sombre", defaut: { motsParLigne: 8, majuscules: false, taille: 3.4 } },
  { id: "minimal", nom: "Minimal", detail: "Discret, sans contour", defaut: { motsParLigne: 6, majuscules: false, taille: 3 } },
];

export const STYLE_DEFAUT: Style = { forme: "reels", position: "bas", motsParLigne: 3, couleur: "#FFD27A", majuscules: true, taille: 5 };

export type Ligne = { debut: number; fin: number; mots: Mot[] };

/** Regroupe les mots en lignes : nombre de mots max, coupure à chaque segment et après une pause. */
export function lignes(res: Pick<Resultat, "mots" | "segments">, motsParLigne: number): Ligne[] {
  const segmentDe = (m: Mot) => res.segments.findIndex((s) => m.debut < s.fin);
  const sortie: Ligne[] = [];
  let courante: Mot[] = [];
  const pousser = () => {
    if (courante.length) sortie.push({ debut: courante[0].debut, fin: courante.at(-1)!.fin, mots: courante });
    courante = [];
  };
  res.mots.forEach((m, i) => {
    const precedent = res.mots[i - 1];
    const changeSegment = precedent && segmentDe(precedent) !== segmentDe(m);
    if (courante.length >= motsParLigne || (precedent && m.debut - precedent.fin > 0.6) || changeSegment) pousser();
    courante.push(m);
  });
  pousser();
  // Chaque ligne reste affichée jusqu'au début de la suivante (au plus 0,8 s de plus).
  return sortie.map((l, i) => ({ ...l, fin: Math.min(sortie[i + 1]?.debut ?? l.fin + 0.8, l.fin + 0.8) }));
}

const texte = (m: Mot, s: Style) => (s.majuscules ? m.mot.toUpperCase() : m.mot);

/* ------------------------------ Exports ------------------------------ */

function horodatage(t: number, sep: "," | ".") {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3_600_000), m = Math.floor(ms / 60_000) % 60, s = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}${sep}${String(ms % 1000).padStart(3, "0")}`;
}

export function versSRT(ls: Ligne[], s: Style): string {
  return ls.map((l, i) => `${i + 1}\n${horodatage(l.debut, ",")} --> ${horodatage(l.fin, ",")}\n${l.mots.map((m) => texte(m, s)).join(" ")}\n`).join("\n");
}

export function versVTT(ls: Ligne[], s: Style): string {
  return "WEBVTT\n\n" + ls.map((l) => `${horodatage(l.debut, ".")} --> ${horodatage(l.fin, ".")}\n${l.mots.map((m) => texte(m, s)).join(" ")}\n`).join("\n");
}

/** ASS : garde la forme choisie (couleurs, position, mot surligné ou karaoké) pour CapCut, Premiere, FFmpeg… */
export function versASS(ls: Ligne[], s: Style, cadrage: Cadrage): string {
  const bgr = (hex: string) => `&H00${hex.slice(5, 7)}${hex.slice(3, 5)}${hex.slice(1, 3)}`.toUpperCase();
  const t = (x: number) => {
    const cs = Math.round(x * 100);
    return `${Math.floor(cs / 360000)}:${String(Math.floor(cs / 6000) % 60).padStart(2, "0")}:${String(Math.floor(cs / 100) % 60).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
  };
  const alignement = { haut: 8, milieu: 5, bas: 2 }[s.position];
  const taille = Math.round(s.taille * cadrage.echelle);
  const margeV = Math.round(cadrage.h * 0.115);
  const gras = s.forme === "reels" ? -1 : 0;
  const bordure = s.forme === "classique" ? 3 : 1; // 3 = bandeau opaque
  const contour = s.forme === "minimal" ? 0 : s.forme === "classique" ? 18 : 6;
  const fond = s.forme === "classique" ? "&H70000000" : "&H64000000";
  const entete = `[Script Info]
ScriptType: v4.00+
PlayResX: ${cadrage.l}
PlayResY: ${cadrage.h}
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Principal,Arial,${taille},&H00FFFFFF,${bgr(s.couleur)},${s.forme === "classique" ? "&H70000000" : "&H00141414"},${fond},${gras},0,0,0,100,100,0,0,${bordure},${contour},0,${alignement},80,80,${margeV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const evenements: string[] = [];
  for (const l of ls) {
    if (s.forme === "reels") {
      l.mots.forEach((actif, j) => {
        const fin = l.mots[j + 1]?.debut ?? l.fin;
        const txt = l.mots.map((m, k) => (k === j ? `{\\c${bgr(s.couleur)}&}${texte(m, s)}{\\c&H00FFFFFF&}` : texte(m, s))).join(" ");
        evenements.push(`Dialogue: 0,${t(actif.debut)},${t(fin)},Principal,,0,0,0,,${txt}`);
      });
    } else if (s.forme === "karaoke") {
      // \kf : remplissage progressif, en centièmes de seconde. Couleur avant remplissage = blanc (Secondary inversé).
      const txt = l.mots.map((m, k) => `{\\kf${Math.max(1, Math.round(((l.mots[k + 1]?.debut ?? m.fin) - m.debut) * 100))}}${texte(m, s)} `).join("");
      evenements.push(`Dialogue: 0,${t(l.debut)},${t(l.fin)},Principal,,0,0,0,,{\\1c${bgr(s.couleur)}&\\2c&H00FFFFFF&}${txt.trim()}`);
    } else {
      evenements.push(`Dialogue: 0,${t(l.debut)},${t(l.fin)},Principal,,0,0,0,,${l.mots.map((m) => texte(m, s)).join(" ")}`);
    }
  }
  return entete + evenements.join("\n") + "\n";
}
