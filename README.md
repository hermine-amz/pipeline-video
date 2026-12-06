# Studio voix off & sous-titres

Un texte entre, une voix off et des sous-titres synchronisés au mot près sortent, dans la forme de ton choix.
Un changeur de voix fait relire un audio existant par une autre voix.

**En ligne : https://pipeline-video-mu.vercel.app** (gratuit, sans compte, 3 essais par outil)

## Ce que fait le studio

- **Texte → voix off + sous-titres** : 15 voix neuronales (France, Québec, Belgique, Suisse, anglais), vitesse réglable,
  minutage de chaque mot. Un bouton « Écouter » fait entendre un extrait de chaque voix (fichiers statiques
  générés par `scripts/extraits.py` : aucun essai consommé).
- **4 formes de sous-titres** : Reels (le mot dit s'allume), karaoké, classique (bandeau), minimal. Position, couleur,
  taille, mots par ligne, majuscules, avec un aperçu 9:16 synchronisé sur la voix. Couleurs libres : palette complète,
  saisie `#hex` ou `rgb()`.
- **Changer la voix** : on dépose un fichier audio (même avec plusieurs voix). Whisper le transcrit **dans le navigateur**,
  puis le texte est relu par la voix choisie. Le texte reconnu peut être corrigé.
- **Exports au choix** : vidéo sous-titrée 1080×1920 en MP4 ou WebM, **avec fond** ou **sans fond** (WebM transparent) ;
  voix seule en MP3 ou WAV ; sous-titres en ASS (stylés), SRT, VTT ou TXT.
- **3 essais par outil et par personne**, suivis par un cookie signé HMAC côté serveur.

## Architecture

| Fichier | Rôle |
|---|---|
| `api/voix.py` | Fonction serverless Python (Vercel) : synthèse edge-tts segment par segment, concaténation MP3 sans réencodage, horodatage des mots, quota. |
| `src/lib/soustitres.ts` | Découpage en lignes (nombre de mots, pauses, segments) et exports SRT / VTT / ASS (`\c` mot actif, `\kf` karaoké). |
| `src/lib/video.ts` | Rendu canvas des sous-titres + MediaRecorder : vidéo avec fond ou transparente, voix incluse. |
| `src/lib/whisper.ts` | Whisper (transformers.js) dans le navigateur : l'audio du visiteur ne quitte pas son ordinateur. |

## Choix techniques

- **Minutage fourni par la synthèse** : edge-tts renvoie la position de chaque mot, donc les sous-titres ne décrochent pas.
- **MP3 recollés sans réencodage** : toutes les pistes ont le même format (48 kb/s CBR), la durée se calcule exactement à partir de la taille.
- **Transcription côté client** : pas de serveur GPU à payer, et la confidentialité de l'audio est garantie.
- **Un essai raté n'est pas décompté** si le service de synthèse ne répond pas.

## Lancer en local

```bash
pip install -r requirements.txt
python scripts/dev_api.py      # API sur http://127.0.0.1:8001
npm install && npm run dev     # site sur http://localhost:3000
```

---

Hermine AMOUZOUN · [portfolio](https://hermine-portfolio.vercel.app)
