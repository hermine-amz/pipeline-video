/**
 * Vidéo verticale des sous-titres, fabriquée dans le navigateur : un canvas 1080×1920 est
 * dessiné image par image pendant que la voix est jouée, et MediaRecorder enregistre les deux.
 * Sans fond, le canvas reste transparent et l'enregistrement WebM (VP8) garde la transparence.
 */
import type { Cadrage } from "./cadrages";
import type { Ligne, Style } from "./soustitres";

export type Fond = { nom: string; haut: string; bas: string };

export const FONDS: Fond[] = [
  { nom: "Nuit", haut: "#2b2b2b", bas: "#0f0f0f" },
  { nom: "Aube", haut: "#ffb88a", bas: "#e0603a" },
  { nom: "Lagune", haut: "#4fb3a9", bas: "#1d4e5f" },
  { nom: "Papier", haut: "#f4f1ea", bas: "#d8d0c0" },
];

const IPS = 30;

const GRAISSE = { reels: 800, karaoke: 700, classique: 600, minimal: 500 } as const;

/** Dessine la ligne de sous-titres affichée à l'instant t. Même rendu que l'aperçu à l'écran. */
export function dessiner(ctx: CanvasRenderingContext2D, ligne: Ligne | undefined, t: number, s: Style, police: string, cadrage: Cadrage) {
  if (!ligne) return;
  const { l: L, h: H } = cadrage;
  const taille = s.taille * cadrage.echelle;
  ctx.font = `${GRAISSE[s.forme]} ${taille}px ${police}`;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";

  // Mots → rangées qui tiennent dans la largeur.
  const largeurMax = L * 0.86;
  const espace = ctx.measureText(" ").width;
  const mots = ligne.mots.map((m, i) => ({
    texte: s.majuscules ? m.mot.toUpperCase() : m.mot,
    actif: t >= m.debut && (ligne.mots[i + 1] ? t < ligne.mots[i + 1].debut : true),
    dit: t >= m.debut,
  }));
  const rangees: (typeof mots)[] = [[]];
  let largeur = 0;
  for (const m of mots) {
    const w = ctx.measureText(m.texte).width;
    if (rangees.at(-1)!.length && largeur + espace + w > largeurMax) {
      rangees.push([]);
      largeur = 0;
    }
    largeur += (rangees.at(-1)!.length ? espace : 0) + w;
    rangees.at(-1)!.push(m);
  }

  const interligne = taille * 1.18;
  const hauteurBloc = interligne * rangees.length;
  const haut = s.position === "haut" ? H * 0.14 : s.position === "milieu" ? (H - hauteurBloc) / 2 : H * 0.84 - hauteurBloc;

  rangees.forEach((r, i) => {
    const largeurs = r.map((m) => ctx.measureText(m.texte).width);
    const total = largeurs.reduce((a, b) => a + b, 0) + espace * (r.length - 1);
    let x = (L - total) / 2;
    const y = haut + interligne * (i + 0.5);

    if (s.forme === "classique") {
      const pad = taille * 0.35;
      ctx.fillStyle = "rgba(0,0,0,.7)";
      ctx.beginPath();
      ctx.roundRect(x - pad, y - interligne / 2, total + 2 * pad, interligne, taille * 0.18);
      ctx.fill();
    }
    r.forEach((m, j) => {
      const couleur =
        s.forme === "reels" ? (m.actif ? s.couleur : "#fff") : s.forme === "karaoke" ? (m.dit ? s.couleur : "#fff") : "#fff";
      ctx.save();
      if (s.forme === "reels") {
        ctx.shadowColor = "rgba(0,0,0,.9)";
        ctx.shadowBlur = taille * 0.12;
        ctx.lineWidth = taille * 0.14;
        ctx.strokeStyle = "#141414";
        ctx.strokeText(m.texte, x, y);
        ctx.shadowColor = "transparent";
      } else if (s.forme === "karaoke") {
        ctx.shadowColor = "rgba(0,0,0,.8)";
        ctx.shadowBlur = taille * 0.25;
        ctx.shadowOffsetY = taille * 0.04;
      } else if (s.forme === "minimal") {
        ctx.shadowColor = "rgba(0,0,0,.45)";
        ctx.shadowBlur = taille * 0.15;
      }
      ctx.fillStyle = couleur;
      ctx.fillText(m.texte, x, y);
      ctx.restore();
      x += largeurs[j] + espace;
    });
  });
}

export type FormatVideo = "mp4" | "webm";

const MIMES: Record<FormatVideo, { opaque: string[]; transparent: string[] }> = {
  mp4: { opaque: ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4"], transparent: [] }, // le MP4 (H.264) ne gère pas la transparence
  webm: { opaque: ["video/webm;codecs=vp9,opus", "video/webm"], transparent: ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp9,opus"] },
};

/** Le type MIME que ce navigateur sait enregistrer pour ce format, ou null. */
export function mimeVideo(format: FormatVideo, transparent: boolean): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  return MIMES[format][transparent ? "transparent" : "opaque"].find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
}

export async function exporterVideo(opts: {
  mp3: Uint8Array;
  lignes: Ligne[];
  style: Style;
  fond: Fond | null; // null = transparent
  format: FormatVideo;
  cadrage: Cadrage;
  onProgres: (pourcent: number) => void;
}): Promise<Blob> {
  const mime = mimeVideo(opts.format, opts.fond === null);
  if (!mime) throw new Error(`Ton navigateur ne sait pas enregistrer de vidéo ${opts.format.toUpperCase()}${opts.fond === null ? " transparente" : ""}. Essaie un autre format, ou Chrome / Edge.`);
  const police = getComputedStyle(document.body).fontFamily;
  await document.fonts.ready;

  const { l: L, h: H } = opts.cadrage;
  const canvas = Object.assign(document.createElement("canvas"), { width: L, height: H });
  const ctx = canvas.getContext("2d", { alpha: opts.fond === null })!;
  const peindre = (t: number) => {
    ctx.clearRect(0, 0, L, H);
    if (opts.fond) {
      const g = ctx.createLinearGradient(L * 0.33, 0, L * 0.67, H);
      g.addColorStop(0, opts.fond.haut);
      g.addColorStop(1, opts.fond.bas);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, L, H);
    }
    dessiner(ctx, opts.lignes.find((l) => t >= l.debut && t < l.fin), t, opts.style, police, opts.cadrage);
  };

  const audio = new AudioContext();
  try {
    const tampon = await audio.decodeAudioData(opts.mp3.slice().buffer);
    const sortieAudio = audio.createMediaStreamDestination();
    const source = audio.createBufferSource();
    source.buffer = tampon;
    source.connect(sortieAudio);

    const flux = new MediaStream([...canvas.captureStream(IPS).getVideoTracks(), ...sortieAudio.stream.getAudioTracks()]);
    const enregistreur = new MediaRecorder(flux, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
    const morceaux: Blob[] = [];
    enregistreur.ondataavailable = (e) => e.data.size && morceaux.push(e.data);
    const fini = new Promise<void>((ok) => (enregistreur.onstop = () => ok()));

    peindre(0);
    enregistreur.start(1000);
    const depart = audio.currentTime + 0.1;
    source.start(depart);
    const duree = tampon.duration + 0.3;

    await new Promise<void>((ok) => {
      const image = () => {
        const t = Math.max(0, audio.currentTime - depart);
        peindre(t);
        opts.onProgres(Math.min(100, Math.round((100 * t) / duree)));
        if (t >= duree) return ok();
        setTimeout(image, 1000 / IPS);
      };
      image();
    });
    enregistreur.stop();
    await fini;
    flux.getTracks().forEach((p) => p.stop());
    return new Blob(morceaux, { type: mime.split(";")[0] });
  } finally {
    audio.close();
  }
}
