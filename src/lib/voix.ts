export type Voix = { id: string; nom: string; detail: string };

// Doit rester identique à la liste VOIX de api/voix.py.
export const VOIX: Voix[] = [
  { id: "fr-FR-DeniseNeural", nom: "Denise", detail: "Femme · France" },
  { id: "fr-FR-HenriNeural", nom: "Henri", detail: "Homme · France" },
  { id: "fr-FR-VivienneMultilingualNeural", nom: "Vivienne", detail: "Femme · France · multilingue" },
  { id: "fr-FR-RemyMultilingualNeural", nom: "Rémy", detail: "Homme · France · multilingue" },
  { id: "fr-FR-EloiseNeural", nom: "Éloïse", detail: "Enfant · France" },
  { id: "fr-FR-YvetteNeural", nom: "Yvette", detail: "Femme · France" },
  { id: "fr-FR-YvesNeural", nom: "Yves", detail: "Homme · France" },
  { id: "fr-CA-SylvieNeural", nom: "Sylvie", detail: "Femme · Québec" },
  { id: "fr-CA-JeanNeural", nom: "Jean", detail: "Homme · Québec" },
  { id: "fr-BE-CharlineNeural", nom: "Charline", detail: "Femme · Belgique" },
  { id: "fr-BE-GerardNeural", nom: "Gérard", detail: "Homme · Belgique" },
  { id: "fr-CH-ArianeNeural", nom: "Ariane", detail: "Femme · Suisse" },
  { id: "fr-CH-FabriceNeural", nom: "Fabrice", detail: "Homme · Suisse" },
  { id: "en-US-AvaMultilingualNeural", nom: "Ava", detail: "Femme · anglais · multilingue" },
  { id: "en-US-AndrewMultilingualNeural", nom: "Andrew", detail: "Homme · anglais · multilingue" },
];

export type Mot = { mot: string; debut: number; fin: number };
export type Resultat = {
  audio: string; // MP3 en base64
  mots: Mot[];
  segments: { debut: number; fin: number }[];
  duree: number;
  restants: number;
};
export type Outil = "voix" | "changer";

export async function genererVoix(outil: Outil, voix: string, debit: number, segments: string[]): Promise<Resultat> {
  const r = await fetch("/api/voix", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ outil, voix, debit, segments }),
  });
  const data = await r.json().catch(() => ({ erreur: "Réponse illisible du serveur." }));
  if (!r.ok) throw Object.assign(new Error(data.erreur ?? "Erreur inattendue."), { restants: data.restants });
  return data;
}

export async function lireQuota(): Promise<Record<Outil, number>> {
  try {
    const r = await fetch("/api/voix", { cache: "no-store" });
    if (r.ok) return await r.json();
  } catch {}
  return { voix: 3, changer: 3 };
}
