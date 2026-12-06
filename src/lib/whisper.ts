/**
 * Transcription dans le navigateur avec Whisper (transformers.js) : gratuit, et l'audio
 * ne quitte jamais l'ordinateur du visiteur. Le modèle (~80 Mo) est téléchargé une fois puis mis en cache.
 */

const BIBLIOTHEQUE = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const MODELE = "onnx-community/whisper-base";
export const DUREE_MAX = 180; // secondes

type Transcripteur = (audio: Float32Array, options: Record<string, unknown>) => Promise<{ text: string } | { text: string }[]>;
type Progression = (etat: { etape: "modele" | "transcription"; pourcent?: number }) => void;

let chargement: Promise<Transcripteur> | null = null;

function charger(onProgres: Progression): Promise<Transcripteur> {
  if (!chargement) {
    chargement = (async () => {
      const { pipeline } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ BIBLIOTHEQUE);
      const fichiers: Record<string, { charge: number; total: number }> = {};
      return pipeline("automatic-speech-recognition", MODELE, {
        progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
          if (p.status === "progress" && p.file && p.total) {
            fichiers[p.file] = { charge: p.loaded ?? 0, total: p.total };
            const vals = Object.values(fichiers);
            const pourcent = (100 * vals.reduce((s, f) => s + f.charge, 0)) / vals.reduce((s, f) => s + f.total, 0);
            onProgres({ etape: "modele", pourcent: Math.round(pourcent) });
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
  const asr = await charger(onProgres);
  onProgres({ etape: "transcription" });
  const audio = await decoder(fichier);
  if (audio.length > 16000 * DUREE_MAX) throw new Error(`Ton fichier dépasse ${DUREE_MAX / 60} minutes. Coupe-le un peu et réessaie.`);
  const r = await asr(audio, { language: langue, task: "transcribe", chunk_length_s: 30, stride_length_s: 5 });
  return (Array.isArray(r) ? r.map((x) => x.text).join(" ") : r.text).replace(/\s+/g, " ").trim();
}
