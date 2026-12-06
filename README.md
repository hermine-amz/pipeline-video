# Pipeline « fiche produit → vidéo »

Une fiche produit (JSON) entre, une vidéo verticale 9:16 prête à publier sort : script, voix off,
sous-titres synchronisés au mot près et montage, sans ouvrir de logiciel de montage.

**Studio en ligne : https://pipeline-video-mu.vercel.app** (voix off, sous-titres stylés, changeur de voix)

## Le studio web

Une interface Next.js qui expose les étapes voix + sous-titres du pipeline, sans installation :

- **Texte → voix off + sous-titres** : 15 voix neuronales, vitesse réglable ; minutage de chaque mot ;
  4 formes de sous-titres (Reels, karaoké, classique, minimal) avec aperçu 9:16 synchronisé ;
  export MP3, ASS (garde la forme), SRT, VTT.
- **Changer la voix** : on dépose plusieurs segments audio (voix différentes), Whisper les transcrit
  **dans le navigateur** (transformers.js), on corrige le texte, puis tout est recollé et relu par une seule voix.
- **3 essais par outil et par personne** (cookie signé HMAC côté serveur).

| Fichier | Rôle |
|---|---|
| `api/voix.py` | Fonction serverless Python (Vercel) : synthèse edge-tts segment par segment, concaténation MP3, horodatage des mots, quota. |
| `src/lib/soustitres.ts` | Découpage en lignes et exports SRT / VTT / ASS (`\c` mot actif, `\kf` karaoké). |
| `src/lib/whisper.ts` | Whisper dans le navigateur : l'audio ne quitte pas l'ordinateur du visiteur. |

Lancer en local : `pip install -r requirements.txt`, `python scripts/dev_api.py` puis `npm install && npm run dev`.

## Le pipeline complet (ligne de commande)

```
python -m pipeline exemples/aube/produit.json
[1/5] Écriture du script…        5 scènes
[2/5] Voix off…                  durée totale : 26.7 s
[3/5] Sous-titres (Whisper)…     66 mots synchronisés
[4/5] Visuels…
[5/5] Montage…
Vidéo prête : sorties/aube.mp4  (74 s)
```

## Les 5 étapes

| Étape | Module | Ce qui se passe |
|---|---|---|
| 1. Script | `pipeline/script.py` | Claude rédige 4 à 6 scènes (accroche → bénéfices → appel à l'action) en sortie JSON structurée. Sans clé API, un script est construit à partir des champs de la fiche : le pipeline marche toujours. |
| 2. Voix off | `pipeline/voix.py` | Une piste par scène (edge-tts), pour caler chaque image exactement sur sa phrase. Les pistes sont assemblées avec FFmpeg. |
| 3. Sous-titres | `pipeline/soustitres.py` | Whisper (faster-whisper, en local) transcrit l'audio **réellement produit** avec l'horodatage de chaque mot. Sous-titres ASS par groupes de 3 mots, mot prononcé en couleur. |
| 4. Visuels | `pipeline/visuels.py` | Pillow compose une image 1080×1920 par scène : dégradé aux couleurs de la marque, produit avec ombre portée, titre, progression. |
| 5. Montage | `pipeline/montage.py` | FFmpeg : zoom lent sur chaque plan, fondus enchaînés, voix, musique optionnelle baissée sous la voix (sidechain), sous-titres incrustés, export H.264/AAC. |

## Choix techniques

- **Transcrire au lieu de réutiliser le texte du script** : la voix de synthèse ne lit jamais au même rythme d'une phrase à l'autre. Whisper donne le minutage réel de chaque mot, donc des sous-titres qui ne décrochent pas.
- **Une piste audio par scène** : la durée de chaque plan vidéo est celle de sa phrase (mesurée avec `ffprobe`), plus un court silence.
- **Toujours un résultat** : si l'API Claude ou une voix échoue, le pipeline bascule sur un script de secours ou une autre voix au lieu de s'arrêter.
- **Audio décodé avec FFmpeg** avant Whisper, pour ne pas dépendre de la version de PyAV installée.

## Installation

Prérequis : Python 3.10+ et [FFmpeg](https://ffmpeg.org/) dans le PATH.

```bash
pip install -r requirements-pipeline.txt
python exemples/aube/dessiner_gourde.py   # crée le visuel de l'exemple
python -m pipeline exemples/aube/produit.json
```

Pour que Claude écrive le script : `export ANTHROPIC_API_KEY=...` (sinon, ou avec `--sans-ia`, le script de secours est utilisé).

Options : `--voix fr-FR-HenriNeural`, `--whisper small|medium`, `--garder` (garde les fichiers intermédiaires), `-o sortie.mp4`.

## Format de la fiche produit

Voir [`exemples/aube/produit.json`](exemples/aube/produit.json) : nom, marque, prix, accroche, bénéfices, appel à l'action,
couleurs de la marque, images du produit (PNG détourés) et musique optionnelle.

> L'exemple « Aube » est un produit fictif créé pour la démonstration.

## Pistes d'amélioration

- Formats 1:1 et 16:9 à partir de la même fiche.
- Plusieurs variantes d'accroche générées d'un coup pour des tests A/B.
- Traitement par lot d'un catalogue entier (CSV).

---

Hermine AMOUZOUN · [portfolio](https://hermine-portfolio.vercel.app)
