"""Étape 3 — Sous-titres synchronisés au mot près avec Whisper (faster-whisper, en local).

On ne réutilise pas le texte du script : on transcrit l'audio réellement produit, ce qui donne
le minutage exact de chaque mot. Le mot prononcé est mis en couleur (style « Reels »).
"""

from __future__ import annotations

from pathlib import Path

MOTS_PAR_LIGNE = 3


def _horodatage(t: float) -> str:
    h, reste = divmod(t, 3600)
    m, s = divmod(reste, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def _charger_audio(audio: Path):
    """Décode l'audio en 16 kHz mono avec FFmpeg (évite les incompatibilités de versions de PyAV)."""
    import subprocess

    import numpy as np

    brut = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(audio), "-f", "s16le", "-ac", "1", "-ar", "16000", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(brut, np.int16).astype(np.float32) / 32768.0


def transcrire(audio: Path, modele: str = "small") -> list[dict]:
    from faster_whisper import WhisperModel

    whisper = WhisperModel(modele, device="cpu", compute_type="int8")
    segments, _ = whisper.transcribe(_charger_audio(audio), language="fr", word_timestamps=True, vad_filter=True)
    mots = []
    for seg in segments:
        for w in seg.words or []:
            texte = w.word.strip()
            if texte:
                mots.append({"mot": texte, "debut": w.start, "fin": w.end})
    return mots


def ecrire_ass(mots: list[dict], sortie: Path, couleur_accent: str, police: str = "Segoe UI") -> Path:
    # ASS attend les couleurs en &HBBGGRR
    r, g, b = couleur_accent[1:3], couleur_accent[3:5], couleur_accent[5:7]
    accent = f"&H00{b}{g}{r}".upper()
    entete = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Mot,{police},78,&H00FFFFFF,&H00FFFFFF,&H00301A2C,&H64000000,-1,0,0,0,100,100,0,0,1,6,2,2,80,80,250,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lignes = []
    groupes = [mots[i : i + MOTS_PAR_LIGNE] for i in range(0, len(mots), MOTS_PAR_LIGNE)]
    for groupe in groupes:
        for j, actif in enumerate(groupe):
            fin = groupe[j + 1]["debut"] if j + 1 < len(groupe) else actif["fin"] + 0.12
            texte = " ".join(
                (f"{{\\c{accent}}}{m['mot']}{{\\c&H00FFFFFF&}}" if k == j else m["mot"]) for k, m in enumerate(groupe)
            )
            lignes.append(f"Dialogue: 0,{_horodatage(actif['debut'])},{_horodatage(fin)},Mot,,0,0,0,,{texte}")
    sortie.write_text(entete + "\n".join(lignes) + "\n", encoding="utf-8")
    return sortie
