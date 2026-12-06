/**
 * Transcription dans le navigateur avec Whisper (transformers.js) : gratuit, et l'audio
 * ne quitte jamais l'ordinateur du visiteur. Le modèle (~80 Mo) est téléchargé une fois puis mis en cache.
 *
 * C'est l'étape lente du changeur de voix : le calcul se fait sur le processeur du visiteur.
 * Mesuré : environ 0,7 s de calcul par seconde d'audio. WebGPU et le multi-thread ont été essayés
 * et étaient plus lents sur les machines testées. On gagne donc du temps en préchargeant le modèle
 * dès l'ouverture de l'onglet, pendant que la personne choisit son fichier.
 */

const BIBLIOTHEQUE = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const MODELE = "onnx-community/whisper-base";
export const DUREE_MAX = 180; // secondes
const SECONDES_DE_CALCUL_PAR_SECONDE = 0.7;

type Transcripteur = (audio: Float32Array, options: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>;
export type Etat = { etape: "modele"; pourcent: number } | { etape: "transcription"; secondes: number };
type Progression = (etat: Etat) => void;

let chargement: Promise<Transcripteur> | null = null;
let rapport: Progression | null = null; // qui suit le téléchargement en ce moment
let dernierPourcent = 0;

function charger(): Promise<Transcripteur> {
  if (!chargement) {
    chargement = (async () => {
      const { pipeline } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ BIBLIOTHEQUE);
      const fichiers: Record<string, { charge: number; total: number }> = {};
      return pipeline("automatic-speech-recognition", MODELE, {
        progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status === "progress" && p.file && p.total) {
            fichiers[p.file] = { charge: p.loaded ?? 0, total: p.total };
            const vals = Object.values(fichiers);
            dernierPourcent = Math.round((100 * vals.reduce((s, f) => s + f.charge, 0)) / vals.reduce((s, f) => s + f.total, 0));
            rapport?.({ etape: "modele", pourcent: dernierPourcent });
          }
        },
      }) as Promise<Transcripteur>;
    })().catch((e) => {
      chargement = null;
      throw e;
    });
  }
  return chargement;
}

/** Lance le téléchargement du modèle en arrière-plan (sans attendre). */
export function prechauffer(): void {
  charger().catch(() => {}); // une erreur ici sera de nouveau tentée au moment de transcrire
}

/** Décode n'importe quel fichier audio (ou vidéo) en mono 16 kHz, le format attendu par Whisper. */
export async function decoder(fichier: File): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const tampon = await ctx.decodeAudioData(await fichier.arrayBuffer());
    if (tampon.numberOfChannels === 1) return tampon.getChannelData(0);
    const [g, d] = [tampon.getChannelData(0), tampon.getChannelData(1)];
    return g.map((v, i) => (v + d[i]) / 2);
  } finally {
    ctx.close();
  }
}

export async function transcrire(fichier: File, langue: string, onProgres: Progression): Promise<string> {
  rapport = onProgres;
  try {
    const audio = await decoder(fichier); // d'abord : un fichier trop long ou illisible est signalé tout de suite
    if (audio.length > 16000 * DUREE_MAX) throw new Error(`Ton fichier dépasse ${DUREE_MAX / 60} minutes. Coupe-le un peu et réessaie.`);
    const enCours = charger();
    if (dernierPourcent < 100) onProgres({ etape: "modele", pourcent: dernierPourcent });
    const asr = await enCours;
    onProgres({ etape: "transcription", secondes: Math.max(3, Math.round((audio.length / 16000) * SECONDES_DE_CALCUL_PAR_SECONDE)) });
    const r = await asr(audio, { language: langue, task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
    return (Array.isArray(r) ? r.map((x) => x.text).join(" ") : r.text).replace(/\s+/g, " ").trim();
  } finally {
    rapport = null;
  }
}
