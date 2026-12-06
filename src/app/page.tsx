import Outils from "@/components/Outils";

const GITHUB = "https://github.com/hermine-amz/pipeline-video";

const PISTES = [
  { n: "01", nom: "Script", module: "pipeline/script.py", largeur: "70%", couleur: "var(--color-piste-1)", texte: "Claude écrit 4 à 6 scènes (accroche, bénéfices, appel à l'action) en JSON structuré. Sans clé API, un script de secours est construit à partir de la fiche : le pipeline aboutit toujours." },
  { n: "02", nom: "Voix off", module: "pipeline/voix.py", largeur: "85%", couleur: "var(--color-piste-2)", texte: "Une piste audio par scène, pour que chaque plan dure exactement le temps de sa phrase, puis assemblage avec de courts silences. C'est le moteur de l'outil ci-dessus." },
  { n: "03", nom: "Sous-titres", module: "pipeline/soustitres.py", largeur: "60%", couleur: "var(--color-piste-3)", texte: "Whisper transcrit l'audio réellement produit, avec l'horodatage de chaque mot. Groupes de trois mots, le mot prononcé s'allume." },
  { n: "04", nom: "Visuels", module: "pipeline/visuels.py", largeur: "78%", couleur: "var(--color-piste-4)", texte: "Pillow compose une image 1080×1920 par scène aux couleurs de la marque : dégradé, produit avec ombre portée, titre et progression." },
  { n: "05", nom: "Montage", module: "pipeline/montage.py", largeur: "100%", couleur: "var(--color-signal)", texte: "FFmpeg anime chaque plan (zoom lent), enchaîne en fondus, mixe voix et musique (baissée sous la voix par sidechain) et incruste les sous-titres." },
];

export default function Accueil() {
  return (
    <div className="mx-auto max-w-[1120px] px-6">
      <nav className="flex items-center justify-between py-6 font-mono text-[13px]" aria-label="Navigation">
        <a href="#" className="flex items-center gap-2.5 font-medium">
          <span className="rec size-2.5 rounded-full bg-signal" aria-hidden="true" />
          fiche → vidéo
        </a>
        <div className="flex gap-5">
          <a href="#studio" className="hover:text-signal">Studio</a>
          <a href="#pipeline" className="hover:text-signal">Pipeline vidéo</a>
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
          prêts pour CapCut ou Premiere. Tes segments ont des voix différentes ? Le changeur de voix les recolle en une seule.
        </p>
      </header>

      <section id="studio" className="scroll-mt-6">
        <Outils />
        <p className="mt-3 text-center font-mono text-xs text-gris">3 essais par outil et par personne, pour garder le service gratuit.</p>
      </section>

      <section id="pipeline" className="scroll-mt-6 py-24">
        <div className="grid items-center gap-14 md:grid-cols-[1.2fr_.8fr]">
          <div>
            <p className="etiquette">Sous le capot · pipeline Python open source</p>
            <h2 className="titre mt-4">Et pour aller jusqu&apos;à la vidéo : une commande.</h2>
            <p className="mt-4 max-w-xl text-lg text-gris">
              Le studio est la partie « voix et sous-titres » d&apos;un pipeline complet. En local, une fiche produit (nom, prix, bénéfices, couleurs,
              photo) devient une vidéo verticale montée, comme celle-ci, générée en 74 secondes.
            </p>
            <div className="mt-8 overflow-x-auto rounded-[18px] bg-encre p-6 font-mono text-[14px] leading-[1.8] text-[#e9e4da]" role="img" aria-label="Exemple d'exécution dans un terminal">
              <div><span className="text-signal">$</span> python -m pipeline exemples/aube/produit.json</div>
              <div>[1/5] Écriture du script…&nbsp;&nbsp;&nbsp;<span className="text-[#8a847a]">5 scènes</span></div>
              <div>[2/5] Voix off…&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;<span className="text-[#8a847a]">26.7 s</span></div>
              <div>[3/5] Sous-titres (Whisper)…&nbsp;<span className="text-[#8a847a]">66 mots</span></div>
              <div>[4/5] Visuels…</div>
              <div>[5/5] Montage…</div>
              <div className="text-piste-2">Vidéo prête : sorties/aube.mp4</div>
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-[320px]">
            <div className="aspect-[9/16] rotate-2 rounded-[34px] bg-encre p-2.5 shadow-[0_40px_80px_-30px_rgba(20,20,20,.45)]">
              <video src="/aube.mp4" poster="/apercu.jpg" controls muted autoPlay loop playsInline className="size-full rounded-[26px] bg-[#222] object-cover" aria-label="Vidéo générée par le pipeline pour la gourde Aube" />
            </div>
            <span className="absolute -left-4 bottom-16 -rotate-4 rounded-lg bg-signal px-3 py-2 font-mono text-xs text-white">générée en 74 s</span>
          </div>
        </div>

        <div className="mt-16 border-t-[1.5px] border-encre">
          {PISTES.map((p) => (
            <div key={p.n} className="grid grid-cols-[44px_1fr] items-start gap-6 border-b border-trait py-6 md:grid-cols-[70px_220px_1fr]">
              <span className="pt-1.5 font-mono text-[13px] text-gris">{p.n}</span>
              <div>
                <h3 className="text-[22px] font-semibold">{p.nom}</h3>
                <p className="mt-1 font-mono text-xs text-gris">{p.module}</p>
                <span className="mt-3.5 block h-2.5 rounded" style={{ width: p.largeur, background: p.couleur }} />
              </div>
              <p className="col-start-2 text-gris md:col-start-3">{p.texte}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="pb-20">
        <div className="flex flex-wrap items-center justify-between gap-8 rounded-[28px] bg-encre p-9 text-papier sm:p-14">
          <div>
            <h2 className="titre">Le code est ouvert.</h2>
            <p className="mt-3 font-mono text-sm text-[#b9b3a8]">pip install -r requirements-pipeline.txt · python -m pipeline ma-fiche.json</p>
          </div>
          <a href={GITHUB} className="inline-flex items-center gap-2 rounded-full bg-signal px-5 py-3 font-semibold text-white transition hover:-translate-y-0.5">
            Code source sur GitHub ↗
          </a>
        </div>
      </section>

      <footer className="flex flex-wrap justify-between gap-3 pb-14 font-mono text-[13px] text-gris">
        <span>Voix : synthèse neuronale Microsoft Edge · « Aube » est un produit fictif.</span>
        <span>
          Conçu et développé par <a href="https://hermine-portfolio.vercel.app" className="underline">Hermine Amouzoun</a>
        </span>
      </footer>
    </div>
  );
}
