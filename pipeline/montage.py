"""Étape 5 — Montage FFmpeg : léger zoom sur chaque image, enchaînement en fondu,
voix off, musique en fond (optionnelle, baissée automatiquement sous la voix) et sous-titres incrustés."""

from __future__ import annotations

import subprocess
from pathlib import Path

FPS = 30
FONDU = 0.35


def _ffmpeg(*args: str, cwd: Path | None = None) -> None:
    subprocess.run(["ffmpeg", "-y", "-v", "error", *args], check=True, cwd=cwd)


def plan_anime(image: Path, duree: float, sortie: Path, sens: int) -> Path:
    """Transforme une image fixe en plan vidéo avec un zoom lent (effet Ken Burns)."""
    images = round((duree + FONDU) * FPS)
    zoom = "min(zoom+0.0007,1.10)" if sens % 2 == 0 else "if(eq(on,1),1.10,max(zoom-0.0007,1.0))"
    _ffmpeg(
        "-loop", "1", "-i", str(image),
        "-vf", f"scale=2160:3840,zoompan=z='{zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={images}:s=1080x1920:fps={FPS},format=yuv420p",
        "-frames:v", str(images), "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", str(sortie),
    )
    return sortie


def monter(plans: list[Path], durees: list[float], voix: Path, ass: Path, sortie: Path, dossier: Path, musique: Path | None = None) -> Path:
    # Enchaînement des plans avec des fondus
    entrees = []
    for p in plans:
        entrees += ["-i", str(p)]
    filtres, precedent, decalage = [], "[0:v]", 0.0
    for i in range(1, len(plans)):
        decalage += durees[i - 1]
        nom = f"[v{i}]"
        filtres.append(f"{precedent}[{i}:v]xfade=transition=fade:duration={FONDU}:offset={decalage:.3f}{nom}")
        precedent = nom
    video_brute = dossier / "video_brute.mp4"
    args = [*entrees]
    if filtres:
        args += ["-filter_complex", ";".join(filtres), "-map", precedent]
    _ffmpeg(*args, "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", "-pix_fmt", "yuv420p", str(video_brute))

    # Audio : voix + musique baissée sous la voix (sidechain), puis sous-titres
    total = sum(durees)
    audio_args = ["-i", str(voix)]
    if musique and musique.exists():
        audio_args += ["-stream_loop", "-1", "-i", str(musique)]
        mix = (
            "[2:a]volume=0.35[m];[m][1:a]sidechaincompress=threshold=0.03:ratio=8:release=400[mb];"
            f"[1:a][mb]amix=inputs=2:duration=first:normalize=0,afade=t=out:st={total - 1:.2f}:d=1[a]"
        )
    else:
        mix = f"[1:a]afade=t=out:st={total - 0.6:.2f}:d=0.6[a]"
    # Le filtre ass est lancé depuis le dossier de travail : chemin relatif, pas d'échappement Windows.
    _ffmpeg(
        "-i", video_brute.name, *[a if not a.endswith((".wav", ".mp3")) else str(Path(a).resolve()) for a in audio_args],
        "-filter_complex", f"[0:v]ass={ass.name}[v];{mix}",
        "-map", "[v]", "-map", "[a]", "-t", f"{total:.2f}",
        "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(sortie.resolve()),
        cwd=dossier,
    )
    return sortie
