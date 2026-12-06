import Outils from "@/components/Outils";

const GITHUB = "https://github.com/hermine-amz/pipeline-video";

const ETAPES = [
  { nom: "La voix", texte: "Une voix de synthèse lit ton texte. Le site note le moment exact où chaque mot est dit." },
  { nom: "Les sous-titres", texte: "Le texte est coupé en petites lignes. Le mot que tu entends change de couleur. Tu choisis le style et la couleur." },
  { nom: "Changer la voix", texte: "Le site écoute ton audio et écrit ce qui est dit. Ensuite, la voix que tu as choisie relit ce texte. Ton fichier reste sur ton ordinateur." },
  { nom: "Télécharger", texte: "Tu prends ce dont tu as besoin : la voix seule, les sous-titres seuls, ou une vidéo avec les sous-titres, avec ou sans fond." },
];

export default function Accueil() {
  return (
    <div className="mx-auto max-w-[1120px] px-6">
      <nav className="flex items-center justify-between gap-4 py-5 text-sm sm:py-6" aria-label="Navigation">
        <a href="#" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap font-semibold">
          <span className="rec size-2.5 rounded-full bg-signal" aria-hidden="true" />
          Studio voix off
        </a>
        <div className="flex gap-5 whitespace-nowrap">
          <a href="#comment" className="hidden hover:text-signal sm:inline">Comment ça marche</a>
          <a href={GITHUB} className="hover:text-signal">Code source</a>
        </div>
      </nav>

      <header className="pb-12 pt-8">
        <h1 className="max-w-3xl font-serif text-[clamp(42px,6vw,76px)] leading-[1.02] tracking-[-.01em]">
          Une voix off et des sous-titres pour tes vidéos.
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-gris">
          Écris ton texte, choisis une voix, et récupère l&apos;audio avec les sous-titres déjà calés sur la voix. Tu as déjà un enregistrement ? Tu
          peux aussi changer la voix. C&apos;est gratuit et sans compte.
        </p>
      </header>

      <section id="studio" className="scroll-mt-6">
        <Outils />
        <p className="mt-3 text-center text-sm text-gris">Tu as 3 essais par outil, pour que le site reste gratuit.</p>
      </section>

      <section id="comment" className="scroll-mt-6 py-20">
        <h2 className="font-serif text-4xl sm:text-5xl">Comment ça marche</h2>
        <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">
          {ETAPES.map((e, i) => (
            <li key={e.nom} className="border-t-[1.5px] border-encre pt-4">
              <h3 className="text-lg font-semibold">
                {i + 1}. {e.nom}
              </h3>
              <p className="mt-2 text-gris">{e.texte}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="flex flex-wrap justify-between gap-3 border-t border-trait py-8 text-sm text-gris">
        <span className="max-w-xl">
          Voix de Microsoft Edge, reconnaissance vocale avec Whisper. Le code est sur{" "}
          <a href={GITHUB} className="underline underline-offset-4">
            GitHub
          </a>
          .
          <span className="mt-1 block text-xs text-gris/80">
            Ce site n&apos;utilise que des outils gratuits. Certains mots peuvent donc être mal compris ou mal prononcés : relis le texte avant de
            l&apos;utiliser.
          </span>
        </span>
        <span>
          Fait par{" "}
          <a href="https://hermine-portfolio.vercel.app" className="underline underline-offset-4">
            Hermine Amouzoun
          </a>
        </span>
      </footer>
    </div>
  );
}
