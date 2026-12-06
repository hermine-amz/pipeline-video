"""Étape 1 — Écrire le script de la vidéo à partir de la fiche produit.

Avec un accès à l'API Claude, le script est rédigé par le modèle (accroche, démonstration,
appel à l'action). Sans accès, un script est construit à partir d'un modèle fixe : le pipeline
fonctionne donc toujours, même hors ligne.
"""

from __future__ import annotations

import json
import os

MODEL = "claude-opus-5-5"

SCHEMA = {
    "type": "object",
    "properties": {
        "scenes": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "titre": {"type": "string", "description": "Texte affiché à l'écran, 2 à 5 mots"},
                    "voix": {"type": "string", "description": "Phrase dite par la voix off, 8 à 22 mots"},
                },
                "required": ["titre", "voix"],
                "additionalProperties": False,
            },
        }
    },
    "required": ["scenes"],
    "additionalProperties": False,
}

CONSIGNES = """Tu écris le script d'une vidéo publicitaire verticale (9:16) de 20 à 30 secondes, en français.
Structure obligatoire, une scène par ligne :
1. Une accroche qui pose un problème ou une envie, compréhensible en 3 secondes.
2. Deux à trois scènes qui montrent les bénéfices concrets (pas une liste de caractéristiques).
3. Une scène finale avec le prix s'il est donné et l'appel à l'action.
Ton : direct, chaleureux, sans superlatifs creux ni promesses invérifiables. N'invente aucune caractéristique
absente de la fiche. Entre 4 et 6 scènes au total."""


def _api_disponible() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))


def script_claude(produit: dict) -> list[dict]:
    import anthropic

    client = anthropic.Anthropic()
    response = client.messages.create(
        model=MODEL,
        max_tokens=4000,
        output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
        system=CONSIGNES,
        messages=[{"role": "user", "content": "Fiche produit :\n" + json.dumps(produit, ensure_ascii=False, indent=2)}],
    )
    if response.stop_reason == "refusal":
        raise RuntimeError("Le modèle a refusé d'écrire ce script.")
    texte = next(b.text for b in response.content if b.type == "text")
    return json.loads(texte)["scenes"]


def script_modele(produit: dict) -> list[dict]:
    """Script de secours, construit sans IA à partir des champs de la fiche."""
    nom = produit["nom"]
    scenes = [{"titre": produit.get("accroche_titre", nom), "voix": produit.get("accroche", f"Découvrez {nom}.")}]
    for b in produit.get("benefices", [])[:3]:
        scenes.append({"titre": b["titre"], "voix": b["texte"]})
    fin = produit.get("appel_action", "Disponible dès maintenant.")
    prix = produit.get("prix")
    scenes.append({"titre": prix or nom, "voix": f"{nom}, {('à ' + prix + '. ') if prix else ''}{fin}"})
    return scenes


def ecrire_script(produit: dict, forcer_modele: bool = False) -> tuple[list[dict], str]:
    """Renvoie les scènes et la source utilisée ("claude" ou "modèle")."""
    if not forcer_modele and _api_disponible():
        try:
            return script_claude(produit), "claude"
        except Exception as e:  # le pipeline ne doit jamais s'arrêter faute de script
            print(f"  ! Claude indisponible ({e.__class__.__name__}), script de secours utilisé.")
    return script_modele(produit), "modèle"
