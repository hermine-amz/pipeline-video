"""Fonction serverless (Vercel, Python) : texte découpé en segments → voix off MP3 + minutage de chaque mot.

POST /api/voix   {"outil": "voix" | "changer", "voix": "fr-FR-DeniseNeural", "debit": 0, "segments": ["…", "…"]}
  → {"audio": "<mp3 en base64>", "mots": [{"mot", "debut", "fin"}], "segments": [{"debut", "fin"}], "restants": 2}
GET  /api/voix   → {"voix": 3, "changer": 3}  (essais restants pour ce visiteur)

Limite : 3 essais par personne et par outil, suivis par un cookie signé et par adresse IP.
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import os
import time
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler

import edge_tts

VOIX = {
    "fr-FR-DeniseNeural", "fr-FR-HenriNeural", "fr-FR-VivienneMultilingualNeural", "fr-FR-RemyMultilingualNeural",
    "fr-FR-EloiseNeural", "fr-FR-YvesNeural", "fr-FR-YvetteNeural", "fr-CA-SylvieNeural", "fr-CA-JeanNeural",
    "fr-BE-CharlineNeural", "fr-BE-GerardNeural", "fr-CH-ArianeNeural", "fr-CH-FabriceNeural",
    "en-US-AvaMultilingualNeural", "en-US-AndrewMultilingualNeural",
}
OUTILS = ("voix", "changer")
ESSAIS_MAX = 3
MAX_SEGMENTS = 12
MAX_CARACTERES = 2500
# Format par défaut d'edge-tts : MP3 mono 48 kbit/s à débit constant → durée = octets × 8 / 48 000.
OCTETS_PAR_SECONDE = 48_000 / 8
SILENCE_ENTRE_SEGMENTS = 0.0

SEL = (os.environ.get("SECRET_SALT") or "pipeline-video-dev").encode()
_par_ip: dict[str, dict[str, int]] = {}  # complément au cookie, tant que l'instance reste chaude


def _signer(valeur: str) -> str:
    return hmac.new(SEL, valeur.encode(), hashlib.sha256).hexdigest()[:16]


def _lire_cookie(entete: str | None, outil: str) -> int:
    if not entete:
        return 0
    c = SimpleCookie()
    try:
        c.load(entete)
    except Exception:
        return 0
    morceau = c.get(f"essais_{outil}")
    if not morceau or "." not in morceau.value:
        return 0
    n, sig = morceau.value.split(".", 1)
    return int(n) if n.isdigit() and hmac.compare_digest(sig, _signer(f"{outil}:{n}")) else ESSAIS_MAX


async def _synthese(texte: str, voix: str, debit: int) -> tuple[bytes, list[dict]]:
    audio, mots = bytearray(), []
    com = edge_tts.Communicate(texte, voix, rate=f"{debit:+d}%", boundary="WordBoundary")
    async for morceau in com.stream():
        if morceau["type"] == "audio":
            audio.extend(morceau["data"])
        elif morceau["type"] == "WordBoundary":
            debut = morceau["offset"] / 1e7
            mots.append({"mot": morceau["text"], "debut": round(debut, 3), "fin": round(debut + morceau["duration"] / 1e7, 3)})
    return bytes(audio), mots


async def generer(segments: list[str], voix: str, debit: int) -> dict:
    resultats = await asyncio.gather(*(_synthese(s, voix, debit) for s in segments))
    audio, mots, bornes, t = bytearray(), [], [], 0.0
    for son, mots_seg in resultats:
        duree = len(son) / OCTETS_PAR_SECONDE
        audio.extend(son)  # des trames MP3 au même format se mettent bout à bout sans réencodage
        mots += [{**m, "debut": round(m["debut"] + t, 3), "fin": round(m["fin"] + t, 3)} for m in mots_seg]
        bornes.append({"debut": round(t, 3), "fin": round(t + duree, 3)})
        t += duree + SILENCE_ENTRE_SEGMENTS
    return {"audio": base64.b64encode(audio).decode(), "mots": mots, "segments": bornes, "duree": round(t, 3)}


class handler(BaseHTTPRequestHandler):
    def _repondre(self, code: int, corps: dict, cookies: list[str] | None = None) -> None:
        data = json.dumps(corps, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        for c in cookies or []:
            self.send_header("Set-Cookie", c)
        self.end_headers()
        self.wfile.write(data)

    def _ip(self) -> str:
        return (self.headers.get("x-forwarded-for") or self.client_address[0]).split(",")[0].strip()

    def _utilises(self, outil: str) -> int:
        return max(_lire_cookie(self.headers.get("cookie"), outil), _par_ip.get(self._ip(), {}).get(outil, 0))

    def do_GET(self) -> None:
        self._repondre(200, {o: max(0, ESSAIS_MAX - self._utilises(o)) for o in OUTILS})

    def do_POST(self) -> None:
        try:
            longueur = min(int(self.headers.get("content-length") or 0), 200_000)
            brut = self.rfile.read(longueur) or b"{}"
            try:
                texte = brut.decode("utf-8")
            except UnicodeDecodeError:  # certains clients (curl sous Windows) envoient du Latin-1
                texte = brut.decode("latin-1")
            corps = json.loads(texte)
            if not isinstance(corps, dict):
                raise ValueError
        except Exception:
            return self._repondre(400, {"erreur": "Requête invalide."})

        outil = corps.get("outil")
        voix = corps.get("voix")
        segments = [s.strip() for s in corps.get("segments", []) if isinstance(s, str) and s.strip()]
        try:
            debit = max(-30, min(30, int(corps.get("debit", 0))))
        except (TypeError, ValueError):
            debit = 0
        if outil not in OUTILS or voix not in VOIX or not segments:
            return self._repondre(400, {"erreur": "Choisis une voix et écris au moins un segment de texte."})
        if len(segments) > MAX_SEGMENTS or sum(map(len, segments)) > MAX_CARACTERES:
            return self._repondre(400, {"erreur": f"Maximum {MAX_SEGMENTS} segments et {MAX_CARACTERES} caractères au total."})

        utilises = self._utilises(outil)
        if utilises >= ESSAIS_MAX:
            return self._repondre(429, {"erreur": "Tu as utilisé tes 3 essais. Merci d'avoir testé l'outil !", "restants": 0})

        debut = time.perf_counter()
        try:
            resultat = asyncio.run(generer(segments, voix, debit))
        except Exception as e:  # service de synthèse indisponible : l'essai n'est pas décompté
            print("synthese", type(e).__name__, e)
            return self._repondre(502, {"erreur": "La synthèse vocale ne répond pas. Réessaie dans un instant (essai non décompté)."})

        n = utilises + 1
        _par_ip.setdefault(self._ip(), {})[outil] = n
        cookie = f"essais_{outil}={n}.{_signer(f'{outil}:{n}')}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax; Secure"
        resultat.update(restants=ESSAIS_MAX - n, secondes=round(time.perf_counter() - debut, 1))
        self._repondre(200, resultat, [cookie])
