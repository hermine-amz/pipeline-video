"""Fiche produit → vidéo prête à publier.

Usage :
    python -m pipeline exemples/aube/produit.json
    python -m pipeline exemples/aube/produit.json --sans-ia --voix fr-FR-HenriNeural
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from pathlib import Path

from .montage import monter, plan_anime
from .script import ecrire_script
from .soustitres import ecrire_ass, transcrire
from .visuels import composer_scene
from .voix import VOIX_PAR_DEFAUT, assembler_voix, generer_voix


def etape(n: int, titre: str) -> float:
    print(f"[{n}/5] {titre}…", flush=True)
    return time.perf_counter()


def main() -> int:
    p = argparse.ArgumentParser(description="Génère une vidéo verticale à partir d'une fiche produit JSON.")
    p.add_argument("fiche", type=Path, help="chemin de la fiche produit (JSON)")
    p.add_argument("-o", "--sortie", type=Path, help="fichier vidéo de sortie (par défaut : sorties/<nom>.mp4)")
    p.add_argument("--sans-ia", action="store_true", help="script construit sans l'API Claude")
    p.add_argument("--voix", default=VOIX_PAR_DEFAUT, help="voix edge-tts à utiliser")
    p.add_argument("--whisper", default="small", help="taille du modèle Whisper (tiny, base, small…)")
    p.add_argument("--garder", action="store_true", help="conserver les fichiers intermédiaires")
    args = p.parse_args()

    if not shutil.which("ffmpeg"):
        print("FFmpeg est introuvable : installe-le puis relance.", file=sys.stderr)
        return 1

    fiche = args.fiche.resolve()
    produit = json.loads(fiche.read_text(encoding="utf-8"))
    nom_fichier = produit.get("id", fiche.parent.name)
    sortie = (args.sortie or Path("sorties") / f"{nom_fichier}.mp4").resolve()
    sortie.parent.mkdir(parents=True, exist_ok=True)
    travail = sortie.parent / f".travail_{nom_fichier}"
    travail.mkdir(exist_ok=True)
    debut = time.perf_counter()

    etape(1, "Écriture du script")
    scenes, source = ecrire_script(produit, forcer_modele=args.sans_ia)
    (travail / "script.json").write_text(json.dumps(scenes, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"      {len(scenes)} scènes (source : {source})")

    etape(2, "Voix off")
    pistes = generer_voix(scenes, travail, voix=args.voix)
    voix, durees = assembler_voix(pistes, travail)
    print(f"      durée totale : {sum(durees):.1f} s")

    etape(3, "Sous-titres (Whisper)")
    mots = transcrire(voix, args.whisper)
    accent = produit.get("couleurs", {}).get("soustitre_actif", "#FFD27A")
    ass = ecrire_ass(mots, travail / "soustitres.ass", accent)
    print(f"      {len(mots)} mots synchronisés")

    etape(4, "Visuels")
    images = produit.get("images", [])
    plans = []
    for i, scene in enumerate(scenes):
        img = (fiche.parent / images[i % len(images)]).resolve() if images else None
        still = composer_scene(scene, produit, img, travail / f"scene_{i:02d}.jpg", i, len(scenes))
        plans.append(plan_anime(still, durees[i], travail / f"plan_{i:02d}.mp4", i))

    etape(5, "Montage")
    musique = (fiche.parent / produit["musique"]).resolve() if produit.get("musique") else None
    monter(plans, durees, voix, ass, sortie, travail, musique)

    if not args.garder:
        shutil.rmtree(travail, ignore_errors=True)
    print(f"\nVidéo prête : {sortie}  ({time.perf_counter() - debut:.0f} s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
