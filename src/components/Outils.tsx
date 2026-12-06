"use client";

import { useEffect, useRef, useState } from "react";
import Rendu from "./Rendu";
import { genererVoix, lireQuota, VOIX, type Outil, type Resultat } from "@/lib/voix";
import { transcrire } from "@/lib/whisper";

const EXEMPLE = `À midi, ta bouteille d'eau est déjà tiède ? Il existe plus simple.

La gourde Aube garde ton eau fraîche toute la journée, même sous le soleil de Cotonou.

Commande-la sur WhatsApp, livraison en 48 heures.`;

type Segment = { id: string; fichier: File; texte: string; etat: "attente" | "encours" | "fait" | "erreur" };

function Quota({ restants }: { restants: number | null }) {
  if (restants === null) return null;
  return (
    <span className={`font-mono text-xs ${restants === 0 ? "text-signal" : "text-gris"}`} aria-live="polite">
      {"●".repeat(restants)}
      {"○".repeat(3 - restants)} {restants} essai{restants > 1 ? "s" : ""} restant{restants > 1 ? "s" : ""} sur 3
    </span>
  );
}

function ChoixVoix({ voix, setVoix, debit, setDebit }: { voix: string; setVoix: (v: string) => void; debit: number; setDebit: (d: number) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
      <label className="block">
        <span className="etiquette">Voix</span>
        <select value={voix} onChange={(e) => setVoix(e.target.value)} className="champ mt-2">
          {VOIX.map((v) => (
            <option key={v.id} value={v.id}>
              {v.nom} · {v.detail}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="etiquette">Vitesse : {debit > 0 ? "+" : ""}{debit} %</span>
        <input type="range" min={-30} max={30} step={5} value={debit} onChange={(e) => setDebit(Number(e.target.value))} className="mt-4 w-full accent-signal" />
      </label>
    </div>
  );
}

export default function Outils() {
  const [onglet, setOnglet] = useState<Outil>("voix");
  const [quota, setQuota] = useState<Record<Outil, number> | null>(null);
  const [voix, setVoix] = useState("fr-FR-DeniseNeural");
  const [debit, setDebit] = useState(0);
  const [texte, setTexte] = useState(EXEMPLE);
  const [segments, setSegments] = useState<Segment[]>([]);
  const [langue, setLangue] = useState("french");
  const [progression, setProgression] = useState("");
  const [resultats, setResultats] = useState<Partial<Record<Outil, Resultat>>>({});
  const [chargement, setChargement] = useState(false);
  const [erreur, setErreur] = useState("");
  const zone = useRef<HTMLInputElement>(null);
  const sortie = useRef<HTMLDivElement>(null);

  useEffect(() => {
    lireQuota().then(setQuota);
  }, []);

  const restants = quota?.[onglet] ?? null;

  async function lancer(outil: Outil, textes: string[]) {
    setErreur("");
    setChargement(true);
    try {
      const r = await genererVoix(outil, voix, debit, textes);
      setResultats((x) => ({ ...x, [outil]: r }));
      setQuota((q) => (q ? { ...q, [outil]: r.restants } : q));
      setTimeout(() => sortie.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur inattendue.");
      const r = (e as { restants?: number }).restants;
      if (typeof r === "number") setQuota((q) => (q ? { ...q, [outil]: r } : q));
    } finally {
      setChargement(false);
    }
  }

  /* ---------- Changer la voix ---------- */
  function ajouterFichiers(liste: FileList | null) {
    if (!liste) return;
    const nouveaux = [...liste].slice(0, 12 - segments.length).map((f) => ({ id: crypto.randomUUID(), fichier: f, texte: "", etat: "attente" as const }));
    setSegments((s) => [...s, ...nouveaux]);
  }
  const deplacer = (i: number, sens: -1 | 1) =>
    setSegments((s) => {
      const t = [...s];
      [t[i], t[i + sens]] = [t[i + sens], t[i]];
      return t;
    });

  async function toutTranscrire() {
    setErreur("");
    for (const seg of segments) {
      if (seg.etat === "fait") continue;
      setSegments((s) => s.map((x) => (x.id === seg.id ? { ...x, etat: "encours" } : x)));
      try {
        const t = await transcrire(seg.fichier, langue, (p) =>
          setProgression(p.etape === "modele" ? `Téléchargement du modèle Whisper (une seule fois) : ${p.pourcent ?? 0} %` : `Transcription de « ${seg.fichier.name} »…`),
        );
        setSegments((s) => s.map((x) => (x.id === seg.id ? { ...x, texte: t, etat: "fait" } : x)));
      } catch (e) {
        console.error(e);
        setSegments((s) => s.map((x) => (x.id === seg.id ? { ...x, etat: "erreur" } : x)));
        setErreur(`Impossible de lire « ${seg.fichier.name} ». Essaie un fichier MP3, WAV ou M4A.`);
      }
    }
    setProgression("");
  }

  const pretsChanger = segments.length > 0 && segments.every((s) => s.etat === "fait" && s.texte.trim());
  const bloque = chargement || restants === 0;

  return (
    <div className="rounded-[32px] border-[1.5px] border-encre bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-1 rounded-full bg-papier p-1" role="tablist">
          {(
            [
              ["voix", "Texte → voix off + sous-titres"],
              ["changer", "Changer la voix"],
            ] as const
          ).map(([id, nom]) => (
            <button key={id} role="tab" aria-selected={onglet === id} onClick={() => { setOnglet(id); setErreur(""); }} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${onglet === id ? "bg-encre text-papier" : "hover:bg-papier-2"}`}>
              {nom}
            </button>
          ))}
        </div>
        <Quota restants={restants} />
      </div>

      {onglet === "voix" ? (
        <div className="mt-6 flex flex-col gap-5">
          <label className="block">
            <span className="etiquette">Ton texte · une ligne vide = un nouveau segment</span>
            <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={7} maxLength={2500} className="champ mt-2 resize-y leading-relaxed" />
            <span className="mt-1 block text-right font-mono text-xs text-gris">{texte.length} / 2500</span>
          </label>
          <ChoixVoix voix={voix} setVoix={setVoix} debit={debit} setDebit={setDebit} />
          <button
            className="bouton self-start"
            disabled={bloque || !texte.trim()}
            onClick={() => lancer("voix", texte.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean))}
          >
            {chargement ? "Génération…" : "Générer la voix off et les sous-titres"}
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-5">
          <p className="max-w-2xl text-gris">
            Tes segments ont des voix différentes ? Dépose-les dans l&apos;ordre : chacun est transcrit, puis l&apos;ensemble est recollé et relu par
            <strong className="text-encre"> une seule voix</strong>, avec les sous-titres. La transcription se fait dans ton navigateur : tes fichiers ne sont
            envoyés nulle part.
          </p>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              ajouterFichiers(e.dataTransfer.files);
            }}
            onClick={() => zone.current?.click()}
            className="cursor-pointer rounded-2xl border-[1.5px] border-dashed border-encre/40 bg-papier p-6 text-center transition hover:border-signal"
          >
            <p className="font-semibold">Dépose tes segments audio ici</p>
            <p className="text-sm text-gris">ou clique pour choisir · MP3, WAV, M4A, MP4 · 12 fichiers max</p>
            <input ref={zone} type="file" accept="audio/*,video/mp4" multiple hidden onChange={(e) => ajouterFichiers(e.target.files)} />
          </div>

          {segments.length > 0 && (
            <ol className="flex flex-col gap-3">
              {segments.map((s, i) => (
                <li key={s.id} className="rounded-2xl bg-papier p-3">
                  <div className="flex items-center gap-2">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-encre font-mono text-xs text-papier">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-sm">{s.fichier.name}</span>
                    <span className="font-mono text-xs text-gris">{{ attente: "à transcrire", encours: "transcription…", fait: "✓ transcrit", erreur: "erreur" }[s.etat]}</span>
                    <button aria-label="Monter" disabled={i === 0} onClick={() => deplacer(i, -1)} className="px-1 disabled:opacity-30">↑</button>
                    <button aria-label="Descendre" disabled={i === segments.length - 1} onClick={() => deplacer(i, 1)} className="px-1 disabled:opacity-30">↓</button>
                    <button aria-label="Retirer" onClick={() => setSegments((x) => x.filter((y) => y.id !== s.id))} className="px-1 text-signal">✕</button>
                  </div>
                  {s.etat === "fait" && (
                    <textarea
                      value={s.texte}
                      onChange={(e) => setSegments((x) => x.map((y) => (y.id === s.id ? { ...y, texte: e.target.value } : y)))}
                      rows={2}
                      aria-label={`Texte du segment ${i + 1}`}
                      className="champ mt-2 bg-white text-sm"
                    />
                  )}
                </li>
              ))}
            </ol>
          )}

          {segments.length > 0 && !pretsChanger && (
            <div className="flex flex-wrap items-center gap-3">
              <select value={langue} onChange={(e) => setLangue(e.target.value)} className="champ w-auto" aria-label="Langue parlée dans les segments">
                <option value="french">Segments en français</option>
                <option value="english">Segments en anglais</option>
              </select>
              <button className="bouton" onClick={toutTranscrire} disabled={!!progression}>
                {progression ? "Transcription…" : "1. Transcrire les segments"}
              </button>
              {progression && <span className="text-sm text-gris">{progression}</span>}
            </div>
          )}

          {pretsChanger && (
            <>
              <p className="text-sm text-gris">Relis et corrige le texte si besoin, puis choisis la voix unique.</p>
              <ChoixVoix voix={voix} setVoix={setVoix} debit={debit} setDebit={setDebit} />
              <button className="bouton self-start" disabled={bloque} onClick={() => lancer("changer", segments.map((s) => s.texte))}>
                {chargement ? "Changement de voix…" : "2. Recoller et changer la voix"}
              </button>
            </>
          )}
          <p className="text-xs text-gris">
            Comment ça marche : Whisper transcrit chaque segment, puis le texte est relu par la voix choisie. Le timbre est donc entièrement remplacé ;
            le rythme et l&apos;intonation d&apos;origine ne sont pas conservés.
          </p>
        </div>
      )}

      {erreur && <p className="mt-4 rounded-xl bg-signal/10 px-4 py-3 text-sm text-signal" role="alert">{erreur}</p>}
      {restants === 0 && !erreur && <p className="mt-4 text-sm text-gris">Tu as utilisé tes 3 essais pour cet outil. Merci de l&apos;avoir testé !</p>}

      {resultats[onglet] && (
        <div ref={sortie} className="mt-10 border-t-[1.5px] border-encre pt-8">
          <p className="etiquette mb-6">Résultat · {resultats[onglet]!.duree.toFixed(1)} s · {resultats[onglet]!.mots.length} mots synchronisés</p>
          <Rendu resultat={resultats[onglet]!} nomFichier={onglet === "voix" ? "voix-off" : "voix-unique"} />
        </div>
      )}
    </div>
  );
}
