"""Dessine le visuel de démonstration (une gourde) pour l'exemple « Aube ».
Dans un vrai usage, on met ici les photos détourées du produit."""

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

W, H = 600, 1300
img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

corps = (110, 260, 490, 1260)
# Corps avec dégradé horizontal (reflet métallique)
masque = Image.new("L", (W, H), 0)
ImageDraw.Draw(masque).rounded_rectangle(corps, radius=150, fill=255)
degrade = Image.new("RGBA", (W, H))
gd = ImageDraw.Draw(degrade)
for x in range(W):
    t = abs((x - 230) / 260)
    c = (int(122 + 60 * (1 - t)), int(58 + 40 * (1 - t)), int(110 + 50 * (1 - t)), 255)
    gd.line([(x, 0), (x, H)], fill=c)
img.paste(degrade, (0, 0), masque)

# Reflet
reflet = Image.new("RGBA", (W, H), (0, 0, 0, 0))
ImageDraw.Draw(reflet).rounded_rectangle((170, 330, 215, 1150), radius=22, fill=(255, 255, 255, 110))
img = Image.alpha_composite(img, reflet.filter(ImageFilter.GaussianBlur(6)))
d = ImageDraw.Draw(img)

# Col et bouchon
d.rounded_rectangle((200, 190, 400, 290), radius=30, fill=(230, 214, 226, 255))
d.rounded_rectangle((180, 60, 420, 210), radius=46, fill=(52, 30, 48, 255))
d.ellipse((250, 0, 350, 100), outline=(52, 30, 48, 255), width=22)

# Étiquette
d.rounded_rectangle((180, 640, 420, 760), radius=24, fill=(248, 240, 246, 235))
d.text((300, 700), "AUBE", fill=(154, 79, 140, 255), anchor="mm", font_size=64)

img.save(Path(__file__).with_name("gourde.png"))
print("gourde.png créée")
