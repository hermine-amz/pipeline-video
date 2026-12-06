import Outils from "@/components/Outils";

const GITHUB = "https://github.com/hermine-amz/pipeline-video";

const ETAPES = [
  { n: "01", nom: "La voix", texte: "Ton texte est lu par une voix neuronale, segment par segment. Chaque mot est horodaté au moment exact où il est prononcé.", couleur: "var(--color-piste-2)" },
  { n: "02", nom: "Les sous-titres", texte: "Les mots sont regroupés en lignes courtes, coupées aux pauses. Le mot dit s'allume, dans la forme et la couleur que tu choisis.", couleur: "var(--color-piste-1)" },
  { n: "03", nom: "Le changement de voix", texte: "Ton audio est d'abord écouté par Whisper, directement dans ton navigateur, puis relu par la nouvelle voix. Plusieurs voix au départ, une seule à l'arrivée.", couleur: "var(--color-piste-3)" },
  { n: "04", nom: "L'export", texte: "MP3, sous-titres ASS, SRT ou VTT, ou une vidéo verticale sous-titrée, avec fond ou transparente pour la poser sur tes propres images.", couleur: "var(--color-signal)" },
];

export default function Accueil() {
  return (
    <div className="mx-auto max-w-[1120px] px-6">
      <nav className="flex items-center justify-between py-6 font-mono text-[13px]" aria-label="Navigation">
        <a href="#" className="flex items-center gap-2.5 font-medium">
          <span className="rec size-2.5 rounded-full bg-signal" aria-hidden="true" />
          studio voix off
        </a>
        <div className="flex gap-5">
          <a href="#studio" className="hover:text-signal">Studio</a>
          <a href="#comment" className="hover:text-signal">Comment ça marche</a>
          <a href={GITHUB} className="hover:text-signal">GitHub ↗</a>
        </div>
      </nav>

      <header className="pb-14 pt-10">
        <p className="etiquette">Studio voix off · gratuit · sans compte</p>
        <h1 className="mt-4 max-w-4xl font-serif text-[clamp(48px,7.5vw,96px)] leading-[.95] tracking-[-.02em]">
          Ton texte entre. <em className="text-signal">Ta voix off</em> et tes sous-titres sortent.
        </h1>
        <p className="mt-6 max-w-2xl text-xl text-gris">
          Choisis une voix et la forme des sous-titres (Reels, karaoké, classique…) : tu récupères le MP3 et des sous-titres synchronisés au mot près,
          prêts pour CapCut ou Premiere. Tu as déjà un audio ? Le changeur de voix le fait relire par une autre voix.
        </p>
      </header>

      <section id="studio" className="scroll-mt-6">
        <Outils />
        <p className="mt-3 text-center font-mono text-xs text-gris">3 essais par outil et par personne, pour garder le service gratuit.</p>
      </section>

      <section id="comment" className="scroll-mt-6 py-24">
        <p className="etiquette">Comment ça marche</p>
        <h2 className="titre mt-4">Quatre étapes, au mot près.</h2>
        <div className="mt-12 border-t-[1.5px] border-encre">
          {ETAPES.map((e) => (
            <div key={e.n} className="grid grid-cols-[44px_1fr] items-start gap-6 border-b border-trait py-6 md:grid-cols-[70px_260px_1fr]">
              <span className="pt-1.5 font-mono text-[13px] text-gris">{e.n}</span>
              <div>
                <h3 className="text-[22px] font-semibold">{e.nom}</h3>
                <span className="mt-3 block h-2.5 w-3/4 rounded" style={{ background: e.couleur }} />
              </div>
              <p className="col-start-2 text-gris md:col-start-3">{e.texte}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="pb-20">
        <div className="flex flex-wrap items-center justify-between gap-8 rounded-[28px] bg-encre p-9 text-papier sm:p-14">
          <div>
            <h2 className="titre">Le code est ouvert.</h2>
            <p className="mt-3 font-mono text-sm text-[#b9b3a8]">Next.js · Python · edge-tts · Whisper (transformers.js)</p>
          </div>
          <a href={GITHUB} className="inline-flex items-center gap-2 rounded-full bg-signal px-5 py-3 font-semibold text-white transition hover:-translate-y-0.5">
            Code source sur GitHub ↗
          </a>
        </div>
      </section>

      <footer className="flex flex-wrap justify-between gap-3 pb-14 font-mono text-[13px] text-gris">
        <span>Voix : synthèse neuronale Microsoft Edge · Reconnaissance vocale : Whisper.</span>
        <span>
          Conçu et développé par <a href="https://hermine-portfolio.vercel.app" className="underline">Hermine Amouzoun</a>
        </span>
      </footer>
    </div>
  );
}
