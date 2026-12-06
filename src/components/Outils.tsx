"use client";

import { useEffect, useRef, useState } from "react";
import Rendu from "./Rendu";
import { genererVoix, lireQuota, VOIX, type Outil, type Resultat } from "@/lib/voix";
import { prechauffer, transcrire } from "@/lib/whisper";

const EXEMPLE = `Tu perds des heures à monter tes vidéos ? Voici une astuce simple.

Écris ton texte, choisis une voix, et récupère ta voix off avec les sous-titres déjà calés.

Abonne-toi pour d'autres astuces chaque semaine.`;

function Quota({ restants }: { restants: number | null }) {
  if (restants === null) return null;
  return (
    <span className={`text-sm ${restants === 0 ? "font-semibold text-signal" : "text-gris"}`} aria-live="polite">
      {restants === 0 ? "Plus d'essai pour cet outil" : `Il te reste ${restants} essai${restants > 1 ? "s" : ""} sur 3`}
    </span>
  );
}

/** Extrait statique de chaque voix (public/voix, généré par scripts/extraits.py) : l'écouter ne coûte aucun essai. */
function Ecouter({ voix, debit }: { voix: string; debit: number }) {
  const [lecture, setLecture] = useState(false);
  const son = useRef<HTMLAudioElement | null>(null);

  useEffect(() => () => son.current?.pause(), []);
  // Changer de voix arrête l'extrait en cours.
  useEffect(() => {
    son.current?.pause();
  }, [voix]);

  function basculer() {
    if (lecture) return son.current?.pause();
    son.current?.pause();
    const a = new Audio(`/voix/${voix}.mp3`);
    a.preservesPitch = true;
    a.playbackRate = 1 + debit / 100; // aperçu de la vitesse choisie
    a.onplay = () => setLecture(true);
    a.onpause = a.onended = () => setLecture(false);
    son.current = a;
    a.play().catch(() => setLecture(false));
  }

  return (
    <button type="button" onClick={basculer} aria-label={lecture ? "Arrêter l'extrait" : "Écouter un extrait de cette voix"} title="Écouter un extrait" className="bouton-contour shrink-0 px-4">
      {lecture ? (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.5" fill="currentColor" /></svg>
      ) : (
        <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor" /></svg>
      )}
      <span className="text-sm">{lecture ? "Stop" : "Écouter"}</span>
    </button>
  );
}

function ChoixVoix({ voix, setVoix, debit, setDebit }: { voix: string; setVoix: (v: string) => void; debit: number; setDebit: (d: number) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
      <div>
        <span className="etiquette" id="etiquette-voix">Voix</span>
        <div className="mt-2 flex gap-2">
          <select value={voix} onChange={(e) => setVoix(e.target.value)} aria-labelledby="etiquette-voix" className="champ">
            {VOIX.map((v) => (
              <option key={v.id} value={v.id}>
                {v.nom} ({v.detail.replaceAll(" · ", ", ")})
              </option>
            ))}
          </select>
          <Ecouter voix={voix} debit={debit} />
        </div>
      </div>
      <label className="block">
        <span className="etiquette">Vitesse : {debit > 0 ? "+" : ""}{debit} %</span>
        <input type="range" min={-30} max={30} step={5} value={debit} onChange={(e) => setDebit(Number(e.target.value))} className="mt-5 w-full accent-signal" />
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
  const [fichier, setFichier] = useState<File | null>(null);
  const [langue, setLangue] = useState("french");
  const [reconnu, setReconnu] = useState<{ fichier: File; langue: string; texte: string } | null>(null);
  const [etape, setEtape] = useState("");
  const [resultats, setResultats] = useState<Partial<Record<Outil, Resultat>>>({});
  const [erreur, setErreur] = useState("");
  const [texteGenere, setTexteGenere] = useState(""); // le texte réellement lu, pour l'export TXT
  const choix = useRef<HTMLInputElement>(null);
  const sortie = useRef<HTMLDivElement>(null);

  useEffect(() => {
    lireQuota().then(setQuota);
  }, []);

  const restants = quota?.[onglet] ?? null;
  const occupe = etape !== "";
  const bloque = occupe || restants === 0;

  async function synthetiser(outil: Outil, textes: string[]) {
    setEtape(outil === "voix" ? "Génération de la voix…" : "Changement de voix…");
    const r = await genererVoix(outil, voix, debit, textes);
    if (outil === "voix") setTexteGenere(textes.join("\n\n"));
    setResultats((x) => ({ ...x, [outil]: r }));
    setQuota((q) => (q ? { ...q, [outil]: r.restants } : q));
    setTimeout(() => sortie.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  async function lancer(action: () => Promise<void>, outil: Outil) {
    setErreur("");
    try {
      await action();
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Erreur inattendue.");
      const r = (e as { restants?: number }).restants;
      if (typeof r === "number") setQuota((q) => (q ? { ...q, [outil]: r } : q));
    } finally {
      setEtape("");
    }
  }

  /** Changer la voix : transcription du fichier (une seule fois par fichier), puis relecture par la nouvelle voix. */
  const changerVoix = () =>
    lancer(async () => {
      if (!fichier) return;
      let t = reconnu?.fichier === fichier && reconnu.langue === langue ? reconnu.texte : "";
      if (!t) {
        setEtape("Écoute de ton fichier…");
        t = await transcrire(fichier, langue, (p) =>
          setEtape(
            p.etape === "modele"
              ? `Préparation de la reconnaissance vocale (une seule fois) : ${p.pourcent} %`
              : `Écoute de ton fichier (environ ${p.secondes} s)…`,
          ),
        );
        if (!t) throw new Error("Aucune parole n'a été détectée dans ce fichier.");
        if (t.length > 2500) throw new Error("Ton fichier contient trop de texte (2 500 caractères maximum). Coupe-le un peu et réessaie.");
        setReconnu({ fichier, langue, texte: t });
      }
      await synthetiser("changer", [t]);
    }, "changer");

  function choisirFichier(f: File | undefined) {
    if (!f) return;
    setFichier(f);
    setErreur("");
  }

  return (
    <div className="rounded-[32px] border-[1.5px] border-encre bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="grid w-full grid-cols-2 gap-1 rounded-full bg-papier p-1 sm:flex sm:w-auto" role="tablist">
          {(
            [
              ["voix", "Texte → voix off + sous-titres", "Texte → voix"],
              ["changer", "Changer la voix", "Changer la voix"],
            ] as const
          ).map(([id, nom, court]) => (
            <button key={id} role="tab" aria-selected={onglet === id} onClick={() => {
              setOnglet(id);
              setErreur("");
              if (id === "changer") prechauffer(); // le modèle se télécharge pendant que la personne choisit son fichier
            }} className={`whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold transition sm:px-4 ${onglet === id ? "bg-encre text-papier" : "hover:bg-papier-2"}`}>
              <span className="sm:hidden">{court}</span>
              <span className="hidden sm:inline">{nom}</span>
            </button>
          ))}
        </div>
        <Quota restants={restants} />
      </div>

      {onglet === "voix" ? (
        <div className="mt-6 flex flex-col gap-5">
          <label className="block">
            <span className="etiquette">Ton texte</span>
            <span className="text-xs text-gris">Laisse une ligne vide pour faire une petite pause.</span>
            <textarea value={texte} onChange={(e) => setTexte(e.target.value)} rows={7} maxLength={2500} className="champ mt-2 resize-y leading-relaxed" />
            <span className="mt-1 block text-right font-mono text-xs text-gris">{texte.length} / 2500</span>
          </label>
          <ChoixVoix voix={voix} setVoix={setVoix} debit={debit} setDebit={setDebit} />
          <button
            className="bouton self-start"
            disabled={bloque || !texte.trim()}
            onClick={() => lancer(() => synthetiser("voix", texte.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean)), "voix")}
          >
            {occupe ? etape : "Générer la voix off et les sous-titres"}
          </button>
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-5">
          <p className="max-w-2xl text-gris">
            Envoie ton audio. La voix est remplacée par celle que tu choisis, et tu as les sous-titres en plus. S&apos;il y a plusieurs voix dans ton
            fichier, il n&apos;en reste <strong className="text-encre">qu&apos;une</strong> à la fin.
          </p>

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              choisirFichier(e.dataTransfer.files[0]);
            }}
            onClick={() => choix.current?.click()}
            className="cursor-pointer rounded-2xl border-[1.5px] border-dashed border-encre/40 bg-papier p-6 text-center transition hover:border-signal"
          >
            {fichier ? (
              <>
                <p className="truncate font-mono font-semibold">{fichier.name}</p>
                <p className="text-sm text-gris">Clique pour choisir un autre fichier</p>
              </>
            ) : (
              <>
                <p className="font-semibold">Dépose ton fichier audio ici</p>
                <p className="text-sm text-gris">ou clique pour le choisir (MP3, WAV, M4A ou MP4, 3 minutes maximum)</p>
              </>
            )}
            <input ref={choix} type="file" accept="audio/*,video/mp4" hidden onChange={(e) => choisirFichier(e.target.files?.[0])} />
          </div>

          <ChoixVoix voix={voix} setVoix={setVoix} debit={debit} setDebit={setDebit} />
          <div className="flex flex-wrap items-center gap-3">
            <button className="bouton" disabled={bloque || !fichier} onClick={changerVoix}>
              {occupe ? etape : "Changer la voix"}
            </button>
            <select value={langue} onChange={(e) => setLangue(e.target.value)} className="champ w-auto py-2 text-sm" aria-label="Langue parlée dans le fichier">
              <option value="french">Fichier en français</option>
              <option value="english">Fichier en anglais</option>
            </select>
          </div>
        </div>
      )}

      {erreur && <p className="mt-4 rounded-xl bg-signal/10 px-4 py-3 text-sm text-signal" role="alert">{erreur}</p>}
      {restants === 0 && !erreur && <p className="mt-4 text-sm text-gris">Tu as utilisé tes 3 essais pour cet outil. Merci de l&apos;avoir testé !</p>}

      {resultats[onglet] && (
        <div ref={sortie} className="mt-10 border-t-[1.5px] border-encre pt-8">
          <p className="mb-6 text-lg font-semibold">
            Résultat : {resultats[onglet]!.duree.toFixed(1)} secondes, {resultats[onglet]!.mots.length} mots
          </p>
          {onglet === "changer" && reconnu && (
            <details className="mb-6 rounded-2xl bg-papier p-4">
              <summary className="cursor-pointer text-sm font-semibold">Un mot mal compris ? Corrige le texte</summary>
              <textarea
                value={reconnu.texte}
                onChange={(e) => setReconnu({ ...reconnu, texte: e.target.value })}
                rows={4}
                maxLength={2500}
                aria-label="Texte entendu dans ton fichier"
                className="champ mt-3 bg-white text-sm"
              />
              <button className="bouton-contour mt-3" disabled={bloque || !reconnu.texte.trim()} onClick={() => lancer(() => synthetiser("changer", [reconnu.texte.trim()]), "changer")}>
                Régénérer avec ce texte (1 essai)
              </button>
            </details>
          )}
          <Rendu
            resultat={resultats[onglet]!}
            nomFichier={onglet === "voix" ? "voix-off" : "nouvelle-voix"}
            texte={onglet === "voix" ? texteGenere : (reconnu?.texte ?? "")}
          />
        </div>
      )}
    </div>
  );
}
