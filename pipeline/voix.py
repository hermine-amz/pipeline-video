"""Étape 2 — Générer la voix off, une piste par scène (pour caler chaque image sur sa phrase)."""

from __future__ import annotations

import asyncio
import subprocess
from pathlib import Path

VOIX_PAR_DEFAUT = "fr-FR-VivienneMultilingualNeural"
VOIX_SECOURS = "fr-FR-DeniseNeural"


def duree(fichier: Path) -> float:
    sortie = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(fichier)],
        capture_output=True, text=True, check=True,
    )
    return float(sortie.stdout.strip())


async def _synthese(texte: str, voix: str, sortie: Path, debit: str) -> None:
    import edge_tts

    await edge_tts.Communicate(texte, voix, rate=debit).save(str(sortie))


def generer_voix(scenes: list[dict], dossier: Path, voix: str = VOIX_PAR_DEFAUT, debit: str = "+6%") -> list[Path]:
    pistes = []
    for i, scene in enumerate(scenes):
        piste = dossier / f"voix_{i:02d}.mp3"
        try:
            asyncio.run(_synthese(scene["voix"], voix, piste, debit))
        except Exception:
            asyncio.run(_synthese(scene["voix"], VOIX_SECOURS, piste, debit))
        pistes.append(piste)
    return pistes


def assembler_voix(pistes: list[Path], dossier: Path, silence: float = 0.35) -> tuple[Path, list[float]]:
    """Concatène les pistes avec un court silence entre elles. Renvoie le fichier et la durée de chaque scène."""
    durees = [duree(p) + silence for p in pistes]
    entrees, filtres = [], []
    for i, p in enumerate(pistes):
        entrees += ["-i", str(p)]
        filtres.append(f"[{i}:a]aresample=44100,apad=pad_dur={silence}[a{i}]")
    concat = "".join(f"[a{i}]" for i in range(len(pistes))) + f"concat=n={len(pistes)}:v=0:a=1[out]"
    sortie = dossier / "voix.wav"
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", *entrees, "-filter_complex", ";".join(filtres + [concat]), "-map", "[out]", str(sortie)],
        check=True,
    )
    return sortie, durees
