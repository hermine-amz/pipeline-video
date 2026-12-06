"""Étape 4 — Composer une image 1080×1920 par scène : fond dégradé aux couleurs de la marque,
visuel du produit, titre de la scène et nom de la marque."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

L, H = 1080, 1920

POLICES_GRAS = [
    "C:/Windows/Fonts/segoeuib.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
POLICES = [
    "C:/Windows/Fonts/seguisb.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]


def police(taille: int, gras: bool = True) -> ImageFont.FreeTypeFont:
    for chemin in POLICES_GRAS if gras else POLICES:
        if Path(chemin).exists():
            return ImageFont.truetype(chemin, taille)
    return ImageFont.load_default(taille)


def _hex(c: str) -> tuple[int, int, int]:
    return tuple(int(c[i : i + 2], 16) for i in (1, 3, 5))


def degrade(haut: str, bas: str) -> Image.Image:
    a, b = _hex(haut), _hex(bas)
    img = Image.new("RGB", (L, H))
    d = ImageDraw.Draw(img)
    for y in range(H):
        t = y / (H - 1)
        d.line([(0, y), (L, y)], fill=tuple(round(a[k] + (b[k] - a[k]) * t) for k in range(3)))
    return img


def _couper_lignes(texte: str, fnt: ImageFont.FreeTypeFont, largeur: int, d: ImageDraw.ImageDraw) -> list[str]:
    lignes, courante = [], ""
    for mot in texte.split():
        essai = f"{courante} {mot}".strip()
        if d.textlength(essai, font=fnt) <= largeur:
            courante = essai
        else:
            lignes.append(courante)
            courante = mot
    return lignes + [courante] if courante else lignes


def composer_scene(scene: dict, produit: dict, image_produit: Path | None, sortie: Path, index: int, total: int) -> Path:
    couleurs = produit.get("couleurs", {})
    fond = degrade(couleurs.get("fond_haut", "#F7EEF5"), couleurs.get("fond_bas", "#E6CFE1"))
    accent = couleurs.get("accent", "#9A4F8C")
    texte_c = couleurs.get("texte", "#2B1A28")

    # Halo doux derrière le produit
    halo = Image.new("RGBA", (L, H), (0, 0, 0, 0))
    ImageDraw.Draw(halo).ellipse((140, 640, 940, 1440), fill=(*_hex(accent), 70))
    fond = Image.alpha_composite(fond.convert("RGBA"), halo.filter(ImageFilter.GaussianBlur(120)))

    if image_produit and image_produit.exists():
        prod = Image.open(image_produit).convert("RGBA")
        prod.thumbnail((760, 820))
        ombre = Image.new("RGBA", (L, H), (0, 0, 0, 0))
        x, y = (L - prod.width) // 2, 1080 - prod.height // 2
        silhouette = Image.new("RGBA", prod.size, (40, 20, 40, 90))
        ombre.paste(silhouette, (x + 24, y + 40), prod.split()[3])
        fond = Image.alpha_composite(fond, ombre.filter(ImageFilter.GaussianBlur(40)))
        fond.alpha_composite(prod, (x, y))

    d = ImageDraw.Draw(fond)

    # Marque en haut
    marque = produit.get("marque", produit["nom"]).upper()
    f_marque = police(34)
    lm = d.textlength(marque, font=f_marque) + 64
    d.rounded_rectangle(((L - lm) / 2, 150, (L + lm) / 2, 222), radius=36, fill=(255, 255, 255, 200))
    d.text((L / 2, 186), marque, font=f_marque, fill=accent, anchor="mm")

    # Titre de la scène
    f_titre = police(96)
    lignes = _couper_lignes(scene["titre"], f_titre, 900, d)
    y = 330
    for ligne in lignes[:3]:
        d.text((L / 2, y), ligne, font=f_titre, fill=texte_c, anchor="mt")
        y += 112

    # Progression
    for i in range(total):
        cx = L / 2 + (i - (total - 1) / 2) * 34
        d.ellipse((cx - 7, 1790 - 7, cx + 7, 1790 + 7), fill=accent if i == index else (*_hex(accent), 70))

    fond.convert("RGB").save(sortie, quality=95)
    return sortie
