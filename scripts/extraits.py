"""Génère un court extrait MP3 par voix (public/voix/<id>.mp3), écouté avant de choisir.

Les extraits sont statiques : les écouter ne consomme aucun essai et ne sollicite pas l'API.
Usage : python scripts/extraits.py
"""
import asyncio
import re
from pathlib import Path

import edge_tts

RACINE = Path(__file__).resolve().parent.parent
SORTIE = RACINE / "public" / "voix"


def voix() -> list[tuple[str, str]]:
    source = (RACINE / "src" / "lib" / "voix.ts").read_text(encoding="utf-8")
    return re.findall(r'id: "([^"]+)", nom: "([^"]+)"', source)


async def extrait(id_: str, nom: str) -> None:
    fichier = SORTIE / f"{id_}.mp3"
    if fichier.exists() and fichier.stat().st_size > 0:
        return
    if id_.startswith("en-"):
        texte = f"Hi, I'm {nom}. This is how your voiceover will sound."
    else:
        texte = f"Bonjour, moi c'est {nom}. Voici à quoi ressemblera ta voix off."
    for essai in range(3):  # le service coupe parfois une connexion : on réessaie
        try:
            await edge_tts.Communicate(texte, id_).save(str(fichier))
            print("ok", id_)
            return
        except edge_tts.exceptions.EdgeTTSException:
            await asyncio.sleep(2 * (essai + 1))
    print("ÉCHEC", id_)


async def main() -> None:
    SORTIE.mkdir(parents=True, exist_ok=True)
    await asyncio.gather(*(extrait(i, n) for i, n in voix()))


asyncio.run(main())
