"""Estrae gli asset fotografici della Mini Radio 50 (1024x738 RGBA)
per public/img/skins/:
  - mini50-face.webp      (chassis base pulito: senza levetta mono statica, senza lancetta statica, senza pomellino tone statico, cap manopole uniformati)
  - mini50-thumb.jpg      (anteprima pulita per il selettore Impostazioni > Radio)
  - mini50-vol-spin.png   (disco rotante VOLUME 104x104 centrato sul perno)
  - mini50-tune-spin.png  (disco rotante TUNING 104x104 centrato sul perno)
  - mini50-tone-spin.png  (disco rotante TONE 64x64 centrato sul perno)
  - mini50-tone-thumb.png (pomellino slitta TONE 24x24)
  - mini50-mono-lever.png (levetta rotante MONO/STEREO 124x124 centrata sul perno)
  - mini50-btn-*.png      (i 7 tasti FUNCTIONS ritagliati al pixel)
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

SRC = Path(r"C:\Users\franc\.cursor\projects\c-Users-franc-Documents-GitHub-Radio\assets\0000-33bc1423-bf46-43e3-9369-4e1a8a79c061.webp")
OUT = Path(r"C:\Users\franc\Documents\GitHub\Radio\public\img\skins")
OUT.mkdir(parents=True, exist_ok=True)

im = Image.open(SRC).convert("RGBA")
W, H = im.size
assert (W, H) == (1024, 738), f"Dimensioni inattese: {(W, H)}"


def extract_circle_cap(img, cx, cy, r, pad=3):
    """Estrae un disco circolare centrato su (cx, cy) con bordo morbido anti-alias."""
    size = (r + pad) * 2
    x0 = cx - r - pad
    y0 = cy - r - pad
    crop = img.crop((x0, y0, x0 + size, y0 + size)).copy()
    mask = Image.new("L", (size, size), 0)
    dr = ImageDraw.Draw(mask)
    dr.ellipse((pad, pad, size - pad - 1, size - pad - 1), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(radius=1.2))
    crop.putalpha(mask)
    return crop


def paint_flat_cap(base, cx, cy, r, color):
    """Uniforma il disco sotto una manopola rotante così la tacca originale non traspare mai."""
    ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
    dr = ImageDraw.Draw(ov)
    dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=color)
    ov = ov.filter(ImageFilter.GaussianBlur(radius=1.5))
    base.alpha_composite(ov)


# 1) Miniatura per il menu Impostazioni > Radio (su sfondo caldo scuro elegante)
thumb_bg = Image.new("RGB", (W, H), (22, 18, 14))
thumb_bg.paste(im, (0, 0), im)
thumb = thumb_bg.resize((320, 231), Image.Resampling.LANCZOS)
thumb.save(OUT / "mini50-thumb.jpg", quality=88)

# 2) Estrai i 3 dischi rotanti delle manopole (VOLUME, TUNING, TONE)
vol_spin = extract_circle_cap(im, cx=207, cy=507, r=49, pad=3)
vol_spin.save(OUT / "mini50-vol-spin.png")

tune_spin = extract_circle_cap(im, cx=874, cy=502, r=49, pad=3)
tune_spin.save(OUT / "mini50-tune-spin.png")

tone_spin = extract_circle_cap(im, cx=882, cy=232, r=29, pad=3)
tone_spin.save(OUT / "mini50-tone-spin.png")

# 3) Estrai il pomellino della slitta verticale TONE (centrato su 796, 230)
tone_thumb = extract_circle_cap(im, cx=796, cy=230, r=9, pad=3)
tone_thumb.save(OUT / "mini50-tone-thumb.png")

# 4) Costruisci una levetta selettore MONO/STEREO vintage 3D nitida e compatta (supersampled 4x -> 120x120)
# Centrata sul perno pulito (cx=860, cy=351): a 0° punta su MONO (punta a x=832, 13px prima della O),
# a 180° punta su STEREO (punta a x=888, 13px prima della S) — zero sovrapposizione sulle scritte!
MONO_CX, MONO_CY = 860, 351
LSIZE = 120
SS = 4
S = LSIZE * SS
SC = S // 2

lever_hi = Image.new("RGBA", (S, S), (0, 0, 0, 0))
px = lever_hi.load()

# Estrai il medaglione metallico centrale reale dall'originale (cx=875, cy=351, r=12)
orig_hub = im.crop((875 - 13, 351 - 13, 875 + 13, 351 + 13)).resize((26 * SS, 26 * SS), Image.Resampling.LANCZOS)

# Disegna il corpo della levetta (goccia/perno + beccuccio snello verso sinistra) con shading 3D morbido
for y in range(S):
    dy = (y - SC) / SS
    for x in range(S):
        dx = (x - SC) / SS
        r = math.hypot(dx, dy)
        # Profilo: cerchio centrale r=17.5 + beccuccio conico verso -X fino a dx=-29.5
        inside = False
        h_val = 0.0
        if r <= 17.5:
            inside = True
            h_val = math.sqrt(max(0.0, 1.0 - (r / 17.5) ** 2))
        if -29.5 <= dx <= 0.0:
            t = (-dx) / 29.5  # 0 al centro, 1 alla punta
            # Semi-larghezza che si stringe dolcemente da 15.0 fino a 2.6 sulla punta arrotondata
            half_w = 15.5 * (1.0 - t) ** 0.85 + 2.4 * t
            if dx < -26.5:
                tip_r = math.hypot(dx + 26.5, dy)
                if tip_r <= 3.0:
                    inside = True
                    ht = math.sqrt(max(0.0, 1.0 - (tip_r / 3.0) ** 2)) * 0.52
                    h_val = max(h_val, ht)
            elif abs(dy) <= half_w:
                inside = True
                # Profilo a schiena d'asino lungo Y + pendenza verso la punta
                hy = math.sqrt(max(0.0, 1.0 - (dy / max(half_w, 1e-4)) ** 2))
                ht = hy * (0.92 - 0.36 * t)
                h_val = max(h_val, ht)
        if not inside:
            continue
        # Normale approssimata per luce dall'alto-sinistra (-0.45, -0.65, 0.61)
        nx = dx / 22.0
        ny = dy / 16.0
        nz = max(0.25, h_val)
        nlen = math.hypot(nx, ny, nz)
        nx, ny, nz = nx / nlen, ny / nlen, nz / nlen
        ndotl = max(0.0, -0.35 * nx - 0.65 * ny + 0.68 * nz)
        spec = max(0.0, -0.25 * nx - 0.55 * ny + 0.80 * nz) ** 10
        # Colore bachelite crema-oliva identico allo chassis della radio
        shade = 0.50 + 0.58 * ndotl
        R = int(min(255, max(0, 178 * shade + 52 * spec)))
        G = int(min(255, max(0, 172 * shade + 48 * spec)))
        B = int(min(255, max(0, 134 * shade + 36 * spec)))
        # Bordino sottile leggermente scuro sul perimetro per stacco pulito
        edge_a = 255
        px[x, y] = (R, G, B, edge_a)

# Incavo sottile + medaglione metallico reale al centro
hub_ring = ImageDraw.Draw(lever_hi)
hub_ring.ellipse((SC - 12.6 * SS, SC - 12.6 * SS, SC + 12.6 * SS, SC + 12.6 * SS), fill=(42, 40, 28, 255))
hub_mask = Image.new("L", (26 * SS, 26 * SS), 0)
ImageDraw.Draw(hub_mask).ellipse((1.8 * SS, 1.8 * SS, 24.2 * SS, 24.2 * SS), fill=255)
hub_mask = hub_mask.filter(ImageFilter.GaussianBlur(radius=1.5))
lever_hi.paste(orig_hub, (SC - 13 * SS, SC - 13 * SS), hub_mask)
# Riflessino sottile sul bordo del medaglione + linea sottile sulla cresta del beccuccio
hub_ring.line([(SC - 26 * SS, SC), (SC - 13.5 * SS, SC)], fill=(238, 234, 206, 170), width=int(1.6 * SS))

lever_crop = lever_hi.resize((LSIZE, LSIZE), Image.Resampling.LANCZOS)
lever_crop.save(OUT / "mini50-mono-lever.png")

# 5) Estrai i 7 tasti FUNCTIONS
BUTTONS = {
    "power":  (293, 581, 351, 613),
    "pause":  (365, 581, 423, 613),
    "fm":     (436, 581, 491, 613),
    "am":     (497, 581, 553, 613),
    "chdown": (561, 581, 618, 613),
    "chup":   (626, 581, 681, 613),
    "cast":   (687, 581, 742, 613),
}
for bname, box in BUTTONS.items():
    bcrop = im.crop(box).copy()
    bcrop.save(OUT / f"mini50-btn-{bname}.png")

# 6) Costruisci la faccia base pulita (mini50-face.webp)
face = im.copy()

# 6a) Uniforma i 3 cap delle manopole sotto gli sprite rotanti
paint_flat_cap(face, 207, 507, 46, (79, 86, 74, 255))
paint_flat_cap(face, 874, 502, 46, (101, 102, 85, 255))
paint_flat_cap(face, 882, 232, 27, (102, 100, 82, 255))

# 6b) Pulisci la lancetta rossa statica nella fessura TUNING SCALE (x=691..709, y=288..365)
# Campiona la porzione pulita della fessura (y=375..445) e clona verticalmente con sfumatura
slot_clean = im.crop((691, 375, 709, 445))
slot_patch = slot_clean.resize((18, 82), Image.Resampling.BILINEAR)
slot_mask = Image.new("L", (18, 82), 255)
sm_dr = ImageDraw.Draw(slot_mask)
for i in range(6):
    a = int(255 * (i + 1) / 7)
    sm_dr.line([(0, i), (17, i)], fill=a)
    sm_dr.line([(0, 81 - i), (17, 81 - i)], fill=a)
face.paste(slot_patch, (691, 286), slot_mask)

# 6c) Pulisci il pomellino statico in cima alla fessura TONE (x=784..809, y=216..244)
# Ricostruisci sfondo crema ai lati + fessura scura verticale al centro (x=792..800)
tone_clean_strip = im.crop((784, 252, 809, 280))
tone_patch = tone_clean_strip.resize((25, 24), Image.Resampling.BILINEAR)
t_mask = Image.new("L", (25, 24), 255)
tm_dr = ImageDraw.Draw(t_mask)
for i in range(4):
    a = int(255 * (i + 1) / 5)
    tm_dr.line([(0, i), (24, i)], fill=a)
    tm_dr.line([(0, 23 - i), (24, 23 - i)], fill=a)
    tm_dr.line([(i, 0), (i, 23)], fill=min(a, 255))
    tm_dr.line([(24 - i, 0), (24 - i, 23)], fill=min(a, 255))
face.paste(tone_patch, (784, 224), t_mask)
# Riempi l'estremità superiore arrotondata della fessura (y=216..227) con il pannello crema pulito
cream_above = im.crop((784, 200, 809, 214)).resize((25, 14), Image.Resampling.BILINEAR)
ca_mask = Image.new("L", (25, 14), 255).filter(ImageFilter.GaussianBlur(1.5))
face.paste(cream_above, (784, 214), ca_mask)

# 6d) Pulizia PERFETTA a superficie bilineare (minimi quadrati 2D sui soli pixel crema puliti intorno)
# ZERO cerchio/fagiolo, ZERO sabbia, ZERO ombra verde, scritte MONO e STEREO pulite al singolo pixel!
import cv2
import numpy as np

face_rgb = np.array(face.convert("RGB"))
h_f, w_f, _ = face_rgb.shape
gray = cv2.cvtColor(face_rgb, cv2.COLOR_RGB2GRAY)

# Raccogli SOLO pixel garantiti 100% crema pulito attorno alla zona MONO/STEREO (escludendo lettere e ombre)
sample_mask = np.zeros((h_f, w_f), dtype=bool)
sample_mask[306:316, 772:948] = True   # fascia pulita sotto TONE
sample_mask[368:392, 768:798] = True   # fascia pulita sotto MONO (a sx dell'ombra)
sample_mask[368:392, 912:948] = True   # fascia pulita sotto STEREO
sample_mask[316:334, 768:816] = True   # fascia pulita sopra MONO
sample_mask[316:334, 912:948] = True   # fascia pulita sopra STEREO

sy_idx, sx_idx = np.where(sample_mask)
A = np.column_stack([np.ones_like(sx_idx), sx_idx, sy_idx, sx_idx * sy_idx]).astype(np.float64)
coeffs = np.linalg.lstsq(A, face_rgb[sy_idx, sx_idx].astype(np.float64), rcond=None)[0]  # (4, 3)

# Valuta il piano crema perfetto su tutto il rettangolo tra TONE e TUNING (x=762..958, y=302..412)
ry0, ry1, rx0, rx1 = 302, 412, 762, 958
gy, gx = np.mgrid[ry0:ry1, rx0:rx1].astype(np.float64)
pred = (
    coeffs[0][None, None, :]
    + coeffs[1][None, None, :] * gx[..., None]
    + coeffs[2][None, None, :] * gy[..., None]
    + coeffs[3][None, None, :] * (gx * gy)[..., None]
)
# Micro-grana fotografica leggerissima (std=1.1 -> identica al pannello liscio, ZERO effetto sabbia)
rng = np.random.default_rng(50)
pred = np.clip(pred + rng.normal(0.0, 1.1, pred.shape), 0, 255).astype(np.float32)

# Maschera morbida sull'area tra MONO e STEREO + ombra sotto MONO (ben dentro [ry0..ry1] così il blur sfuma a 0!)
clean_m = np.zeros((ry1 - ry0, rx1 - rx0), dtype=np.float32)
cv2.rectangle(clean_m, (802 - rx0, 316 - ry0), (902 - rx0, 388 - ry0), 1.0, -1)
clean_m = cv2.GaussianBlur(clean_m, (31, 31), 0)[..., None]

sub_orig = face_rgb[ry0:ry1, rx0:rx1].astype(np.float32)
sub_out = sub_orig * (1.0 - clean_m) + pred * clean_m

# Ripristina i tratti nitidi di MONO (x=766..806 per M-O-N) e STEREO (x=901..950) sopra lo sfondo pulito
for bx0, by0, bx1, by1 in [(766, 338, 807, 356), (901, 338, 950, 356)]:
    lx0, ly0, lx1, ly1 = bx0 - rx0, by0 - ry0, bx1 - rx0, by1 - ry0
    orig_g = gray[by0:by1, bx0:bx1].astype(np.float32)
    bg_g = cv2.cvtColor(pred[ly0:ly1, lx0:lx1].astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    darkness = np.clip((bg_g - orig_g - 22.0) / 48.0, 0.0, 1.0)[..., None]
    ink_col = np.array([34.0, 29.0, 20.0], dtype=np.float32)
    sub_out[ly0:ly1, lx0:lx1] = sub_out[ly0:ly1, lx0:lx1] * (1.0 - darkness) + ink_col * darkness

# Clona la PRIMA "O" di MONO (x=781..794, y=338..356 — identica e intatta!) come seconda "O" di MONO (x=807..820)
o_src_g = gray[338:356, 781:794].astype(np.float32)
o_bg_g = cv2.cvtColor(pred[338 - ry0:356 - ry0, 781 - rx0:794 - rx0].astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
o_dark = np.clip((o_bg_g - o_src_g - 22.0) / 48.0, 0.0, 1.0)[..., None]
sub_out[338 - ry0:357 - ry0, 807 - rx0:821 - rx0] = pred[338 - ry0:357 - ry0, 807 - rx0:821 - rx0]
ink_col = np.array([34.0, 29.0, 20.0], dtype=np.float32)
sub_out[338 - ry0:356 - ry0, 807 - rx0:820 - rx0] = (
    sub_out[338 - ry0:356 - ry0, 807 - rx0:820 - rx0] * (1.0 - o_dark) + ink_col * o_dark
)

face_rgb[ry0:ry1, rx0:rx1] = np.clip(sub_out, 0, 255).astype(np.uint8)
alpha_ch = np.array(face)[:, :, 3]
face = Image.fromarray(np.dstack([face_rgb, alpha_ch]), mode="RGBA")

# Micro-ombra di contatto delicata (solo sotto il perno r=15px -> il pirulino appare fisicamente incassato)
well_ov = Image.new("RGBA", face.size, (0, 0, 0, 0))
wdr = ImageDraw.Draw(well_ov)
wdr.ellipse((MONO_CX - 15, MONO_CY - 15, MONO_CX + 15, MONO_CY + 15), fill=(44, 38, 24, 42))
well_ov = well_ov.filter(ImageFilter.GaussianBlur(radius=2.0))
face.alpha_composite(well_ov)

# 6e) Incavo scuro sotto i 7 tasti FUNCTIONS così quando rientrano si vede il bordo reale della feritoia
slot_ov = Image.new("RGBA", face.size, (0, 0, 0, 0))
sdr = ImageDraw.Draw(slot_ov)
for x0, y0, x1, y1 in BUTTONS.values():
    sdr.rounded_rectangle((x0 - 1, y0 - 1, x1 + 1, y1 + 1), radius=4, fill=(18, 16, 12, 235))
face.alpha_composite(slot_ov)

face.save(OUT / "mini50-face.webp", format="WEBP", quality=92, method=6)
print("Generated all Mini Radio 50 assets in", OUT)
