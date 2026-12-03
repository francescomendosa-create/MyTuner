"""Upgrade HD grafico completo per Mini Radio 50 (v488):
- 3 regolatori rotanti UNIFICATI e realistici 3D (VOLUME 512, TUNING 512, TONE 384):
  ghiera metallica bisellata, godronatura fine perimetrale, faccia tornita concentrica
  con riflesso anisotropico, puntatore avorio 3D scolpito e bisellato centrato a 0° (ore 12).
- Levetta MONO/STEREO (384x384) e cursore slitta TONE (192x192) rifiniti 3D HD coordinati.
- Faccia mini50-face.webp (2048x1476):
  * pulizia totale del difetto/alone sotto MONO/STEREO e della 'O' finale di STEREO;
  * enhancement multi-scala delle texture (scocca, griglia, ghiere, manico) con maschera
    di protezione dedicata su TUTTI i testi e sulla scala FM/AM per non rovinarli;
  * 7 tasti FUNCTIONS estratti in HD 2x con bordi e simboli puliti.
"""
import math
from pathlib import Path
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = Path(r"C:\Users\franc\.cursor\projects\c-Users-franc-Documents-GitHub-Radio\assets\0000-33bc1423-bf46-43e3-9369-4e1a8a79c061.webp")
OUT = Path(r"C:\Users\franc\Documents\GitHub\Radio\public\img\skins")
OUT.mkdir(parents=True, exist_ok=True)


def render_vintage_knob(size: int, small: bool = False) -> Image.Image:
    """Genera una manopola vintage anni '50 fotorealistica HD (tutti e 3 uguali e coordinati).
    Puntatore avorio scolpito centrato esattamente a 0° (ore 12, verso -Y).
    Luce coerente dall'alto-sinistra (-0.55, -0.68, 0.48) come sulla scocca Mini 50.
    """
    ss = 2
    S = size * ss
    c = (S - 1) * 0.5
    R_max = S * 0.486  # leggero margine anti-alias sul bordo

    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx - c) / R_max
    dy = (yy - c) / R_max
    r = np.hypot(dx, dy)
    ang = np.arctan2(dy, dx)  # 0 a destra, -pi/2 in alto

    # Direzione luce dall'alto-sinistra
    lx, ly, lz = -0.52, -0.66, 0.54
    ln = math.sqrt(lx * lx + ly * ly + lz * lz)
    lx, ly, lz = lx / ln, ly / ln, lz / ln
    # Direzione half-vector per speculare
    hx, hy, hz = lx, ly, lz + 1.0
    hn = math.sqrt(hx * hx + hy * hy + hz * hz)
    hx, hy, hz = hx / hn, hy / hn, hz / hn

    # Coseno dell'angolo rispetto alla luce (per ombreggiatura radiale delle ghiere)
    cos_dir = (dx * lx + dy * ly) / np.maximum(r, 1e-5)

    # Coordinate radiali delle zone (proporzionate leggermente su TONE piccolo per leggibilità)
    r_bevel_out = 0.995
    r_knurl_out = 0.942 if not small else 0.935
    r_knurl_in = 0.858 if not small else 0.840
    r_chrome_out = r_knurl_in
    r_chrome_in = 0.808 if not small else 0.782
    r_groove_in = 0.786 if not small else 0.758
    r_center_ring = 0.275 if not small else 0.295

    rgb = np.zeros((S, S, 3), dtype=np.float32)
    alpha = np.clip((r_bevel_out - r) * (R_max * 0.85), 0.0, 1.0)

    # --- 1) Ghiera esterna metallica smussata (0.942..0.995) ---
    m_out = (r >= r_knurl_out) & (r <= r_bevel_out + 0.02)
    t_out = np.clip((r - r_knurl_out) / (r_bevel_out - r_knurl_out), 0.0, 1.0)
    # Profilo convesso smussato
    slope_out = (t_out - 0.35) * 1.45
    nx_o = (dx / np.maximum(r, 1e-5)) * slope_out
    ny_o = (dy / np.maximum(r, 1e-5)) * slope_out
    nz_o = np.sqrt(np.clip(1.0 - np.minimum(0.95, nx_o * nx_o + ny_o * ny_o), 0.05, 1.0))
    ndotl_o = np.clip(nx_o * lx + ny_o * ly + nz_o * lz, 0.0, 1.0)
    spec_o = np.clip(nx_o * hx + ny_o * hy + nz_o * hz, 0.0, 1.0) ** 28
    # Champagne-cromo brunito caldo (abbina bene sia le ghiere verde-cromo sia la bachelite)
    base_chrome = np.array([152.0, 148.0, 132.0], dtype=np.float32)
    col_out = base_chrome * (0.28 + 0.88 * ndotl_o)[..., None] + np.array([115.0, 112.0, 96.0]) * spec_o[..., None]
    # Scurimento sottile proprio sul bordo estremo (ombra di contatto nell'incavo)
    rim_dark = np.clip(1.0 - np.maximum(0.0, (t_out - 0.82) / 0.18) * 0.65, 0.3, 1.0)
    col_out *= rim_dark[..., None]

    # --- 2) Corona godronata / zigrinata (0.858..0.942) ---
    n_teeth = 64 if not small else 48
    tooth_wave = np.sin(ang * n_teeth)
    tooth_slope = np.cos(ang * n_teeth) * 0.42
    # Tangente unitaria (-dy/r, dx/r)
    tx = -dy / np.maximum(r, 1e-5)
    ty = dx / np.maximum(r, 1e-5)
    t_kn = np.clip((r - r_knurl_in) / (r_knurl_out - r_knurl_in), 0.0, 1.0)
    rad_slope = (t_kn - 0.5) * 0.55
    nx_k = tx * tooth_slope + (dx / np.maximum(r, 1e-5)) * rad_slope
    ny_k = ty * tooth_slope + (dy / np.maximum(r, 1e-5)) * rad_slope
    nz_k = np.sqrt(np.clip(1.0 - np.minimum(0.92, nx_k * nx_k + ny_k * ny_k), 0.08, 1.0))
    ndotl_k = np.clip(nx_k * lx + ny_k * ly + nz_k * lz, 0.0, 1.0)
    spec_k = np.clip(nx_k * hx + ny_k * hy + nz_k * hz, 0.0, 1.0) ** 18
    # Bachelite/bronzo-oliva scuro con dentini nitidi
    base_knurl = np.array([58.0, 56.0, 48.0], dtype=np.float32)
    crest_boost = (0.82 + 0.24 * tooth_wave)[..., None]
    col_knurl = (
        base_knurl * crest_boost * (0.34 + 0.92 * ndotl_k)[..., None]
        + np.array([92.0, 88.0, 74.0]) * spec_k[..., None]
    )

    # --- 3) Anello lucido interno bisellato (0.808..0.858) ---
    t_ch = np.clip((r - r_chrome_in) / (r_chrome_out - r_chrome_in), 0.0, 1.0)
    # Profilo a cordoncino tornito (convesso al centro)
    slope_ch = (t_ch - 0.48) * 1.9
    nx_c = (dx / np.maximum(r, 1e-5)) * slope_ch
    ny_c = (dy / np.maximum(r, 1e-5)) * slope_ch
    nz_c = np.sqrt(np.clip(1.0 - np.minimum(0.95, nx_c * nx_c + ny_c * ny_c), 0.05, 1.0))
    ndotl_c = np.clip(nx_c * lx + ny_c * ly + nz_c * lz, 0.0, 1.0)
    spec_c = np.clip(nx_c * hx + ny_c * hy + nz_c * hz, 0.0, 1.0) ** 34
    # Riflesso anisotropico tipico metallo tornito
    aniso_ch = (0.5 + 0.5 * np.cos(2.0 * (ang + 0.68))) ** 2
    col_chrome = (
        np.array([178.0, 174.0, 154.0], dtype=np.float32) * (0.26 + 0.72 * ndotl_c + 0.22 * aniso_ch)[..., None]
        + np.array([128.0, 125.0, 108.0]) * spec_c[..., None]
    )

    # --- 4) Gola incisa scura (0.786..0.808) ---
    t_gr = np.clip((r - r_groove_in) / (r_chrome_in - r_groove_in), 0.0, 1.0)
    # Ombra profonda nel solco + micro-riflesso sul lato opposto alla luce
    groove_lit = 0.24 + 0.34 * np.clip(-cos_dir, 0.0, 1.0) * (1.0 - t_gr)
    col_groove = np.array([44.0, 43.0, 36.0], dtype=np.float32) * groove_lit[..., None]

    # --- 5) Faccia centrale metallica tornita concentrica (0..0.786) ---
    rn = np.clip(r / r_groove_in, 0.0, 1.0)
    # Leggera bombatura/concavità vintage (leggermente incavata verso il centro, rialzata sul bordo)
    bowl_slope = -0.22 * np.sin(rn * math.pi) + 0.14 * (rn ** 3)
    # Solchi concentrici da tornio a più frequenze (sempre ben visibili anche dopo downscale!)
    lathe_freq1 = 58.0 if not small else 36.0
    lathe_freq2 = 126.0 if not small else 78.0
    lathe = (
        0.55 * np.sin(rn * lathe_freq1 * math.pi)
        + 0.35 * np.sin(rn * lathe_freq2 * math.pi + 0.9)
        + 0.10 * np.cos(rn * 22.0 * math.pi)
    )
    # Micro-anello decorativo inciso attorno al mozzo centrale
    hub_groove = np.exp(-((r - r_center_ring) / 0.014) ** 2)
    hub_rim = np.exp(-((r - (r_center_ring + 0.016)) / 0.012) ** 2)

    nx_f = (dx / np.maximum(r, 1e-5)) * (bowl_slope + 0.045 * lathe)
    ny_f = (dy / np.maximum(r, 1e-5)) * (bowl_slope + 0.045 * lathe)
    nz_f = np.sqrt(np.clip(1.0 - np.minimum(0.9, nx_f * nx_f + ny_f * ny_f), 0.1, 1.0))
    ndotl_f = np.clip(nx_f * lx + ny_f * ly + nz_f * lz, 0.0, 1.0)

    # Riflesso conico anisotropico da metallo spazzolato al tornio (2 lobi luminosi diagonali!)
    aniso_lobe = (0.5 + 0.5 * np.cos(2.0 * (ang + 0.72))) ** 2.4
    aniso_sec = (0.5 + 0.5 * np.cos(2.0 * (ang - 0.85))) ** 3.2
    # Sfumatura direzionale morbida (più luminosa in alto-sinistra, più calda/scura in basso-destra)
    dir_grad = np.clip(0.5 - 0.34 * dx - 0.42 * dy, 0.05, 1.0)

    # Tinta unificata: bronzo-oliva antracite scuro vintage (elegante e identica per VOL, TUNING, TONE!)
    face_base = np.array([72.0, 74.0, 62.0], dtype=np.float32)
    face_light = (
        0.46
        + 0.44 * ndotl_f
        + 0.24 * dir_grad
        + 0.28 * aniso_lobe * (0.35 + 0.65 * rn)
        + 0.08 * aniso_sec
        + 0.055 * lathe
    )
    # Ombra interna morbida proiettata dalla ghiera alta sul bordo in alto-sinistra della faccia
    inner_ao = 1.0 - 0.32 * np.clip((rn - 0.84) / 0.16, 0.0, 1.0) * (0.45 + 0.55 * np.clip(cos_dir, 0.0, 1.0))
    col_face = face_base * (face_light * inner_ao)[..., None]
    # Riflessino metallico caldo nei lobi anisotropici
    col_face += np.array([46.0, 45.0, 35.0], dtype=np.float32) * (aniso_lobe * (0.25 + 0.75 * rn) * (0.4 + 0.6 * dir_grad))[..., None]
    # Incisione e lucentezza del cerchietto centrale
    col_face *= (1.0 - 0.28 * hub_groove)[..., None]
    col_face += np.array([34.0, 33.0, 27.0], dtype=np.float32) * (hub_rim * (0.35 + 0.65 * dir_grad))[..., None]

    # Micro-grana metallica leggerissima
    rng = np.random.default_rng(5088 if not small else 5089)
    grain = rng.normal(0.0, 1.8, (S, S, 1)).astype(np.float32)
    col_face += grain

    # Composizione radiale pulita con transizioni anti-alias morbide
    def smoothstep(edge0, edge1, x):
        t = np.clip((x - edge0) / max(edge1 - edge0, 1e-6), 0.0, 1.0)
        return t * t * (3.0 - 2.0 * t)

    aa = 2.2 / R_max
    w_groove = smoothstep(r_groove_in - aa, r_groove_in + aa, r)
    w_chrome = smoothstep(r_chrome_in - aa, r_chrome_in + aa, r)
    w_knurl = smoothstep(r_knurl_in - aa, r_knurl_in + aa, r)
    w_out = smoothstep(r_knurl_out - aa, r_knurl_out + aa, r)

    rgb = col_face * (1.0 - w_groove)[..., None] + col_groove * w_groove[..., None]
    rgb = rgb * (1.0 - w_chrome)[..., None] + col_chrome * w_chrome[..., None]
    rgb = rgb * (1.0 - w_knurl)[..., None] + col_knurl * w_knurl[..., None]
    rgb = rgb * (1.0 - w_out)[..., None] + col_out * w_out[..., None]

    # --- 6) Puntatore / tacca avorio 3D scolpito e bisellato (centrato esattamente su dx=0, dy<0 -> ore 12!) ---
    # Estensione da y_bot=+0.055 (appena sotto il centro) fino a y_top=-0.915 (arriva fin sulla ghiera!)
    y_top = -0.905 if not small else -0.895
    y_bot = 0.055 if not small else 0.060
    w_top = 0.056 if not small else 0.068
    w_bot = 0.068 if not small else 0.080

    # Distanza SDF dalla capsula leggermente rastremata (dx=0, y in [y_top..y_bot])
    t_p = np.clip((dy - y_top) / (y_bot - y_top), 0.0, 1.0)
    half_w = w_top + (w_bot - w_top) * t_p
    y_clamped = np.clip(dy, y_top + w_top * 0.7, y_bot - w_bot * 0.7)
    # SDF in unità normalizzate
    sdf_cap = np.hypot(dx, dy - y_clamped) - half_w
    # Ombra proiettata morbida in basso-destra (shift +0.028, +0.032)
    y_clamped_sh = np.clip(dy - 0.030, y_top + w_top * 0.7, y_bot - w_bot * 0.7)
    t_sh = np.clip((dy - 0.030 - y_top) / (y_bot - y_top), 0.0, 1.0)
    hw_sh = w_top + (w_bot - w_top) * t_sh
    sdf_sh = np.hypot(dx - 0.026, dy - 0.030 - y_clamped_sh) - hw_sh
    sh_mask = np.clip(1.0 - smoothstep(-0.015, 0.055, sdf_sh), 0.0, 1.0)
    # Sede scura incisa subito attorno al puntatore (dà l'effetto "incastonato nel metallo")
    seat_mask = np.clip(1.0 - smoothstep(0.0, 0.024, sdf_cap), 0.0, 1.0)
    rgb *= (1.0 - 0.48 * sh_mask)[..., None]
    rgb *= (1.0 - 0.52 * seat_mask)[..., None]

    # Corpo del puntatore avorio 3D (profilo a dorso smussato con cresta luminosa)
    ptr_mask = np.clip(1.0 - smoothstep(-aa * 0.9, aa * 0.9, sdf_cap), 0.0, 1.0)
    # Coordinata normalizzata rispetto allo spessore del puntatore (-1 sx .. +1 dx)
    ux = np.clip(dx / np.maximum(half_w, 1e-4), -1.0, 1.0)
    # Bevel ai capi (top e bot)
    cap_end_top = np.clip((dy - y_top) / (w_top * 1.15), 0.0, 1.0)
    cap_end_bot = np.clip((y_bot - dy) / (w_bot * 1.15), 0.0, 1.0)
    end_slope = (1.0 - cap_end_top) * (-0.75) + (1.0 - cap_end_bot) * 0.75
    # Profilo trapezoidale smussato (più piatto sulla cresta, inclinato sui bordi -> riflesso netto!)
    nx_p = np.sign(ux) * (np.abs(ux) ** 1.35) * 0.82
    ny_p = end_slope * 0.75
    nz_p = np.sqrt(np.clip(1.0 - np.minimum(0.95, nx_p * nx_p + ny_p * ny_p), 0.05, 1.0))
    ndotl_p = np.clip(nx_p * lx + ny_p * ly + nz_p * lz, 0.0, 1.0)
    spec_p = np.clip(nx_p * hx + ny_p * hy + nz_p * hz, 0.0, 1.0) ** 22

    # Avorio/crema caldo vintage (coordinato con la plancia della Mini 50)
    ivory_base = np.array([232.0, 224.0, 198.0], dtype=np.float32)
    # Leggerissima sfumatura lungo la lunghezza (più chiara in cima verso la luce)
    len_shade = 1.04 - 0.09 * t_p
    col_ptr = (
        ivory_base * ((0.56 + 0.50 * ndotl_p) * len_shade)[..., None]
        + np.array([62.0, 60.0, 50.0], dtype=np.float32) * spec_p[..., None]
    )
    # Sottilissima linea di cresta chiara sul lato sinistro del dorso
    crest = np.exp(-((ux + 0.24) / 0.28) ** 2) * cap_end_top * cap_end_bot
    col_ptr += np.array([22.0, 21.0, 18.0], dtype=np.float32) * crest[..., None]
    # Bordo inferiore/destro leggermente ambrato per spessore fisico
    edge_shade = np.clip(-sdf_cap / max(w_top * 0.25, 1e-4), 0.0, 1.0)
    col_ptr *= (0.78 + 0.22 * edge_shade)[..., None]

    rgb = rgb * (1.0 - ptr_mask)[..., None] + col_ptr * ptr_mask[..., None]

    rgba = np.dstack([
        np.clip(rgb, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ])
    img_hi = Image.fromarray(rgba, mode="RGBA")
    return img_hi.resize((size, size), Image.Resampling.LANCZOS)


def render_mono_lever(size: int = 384) -> Image.Image:
    """Levetta selettore MONO/STEREO 3D HD in bachelite crema-avorio lucida
    con medaglione centrale metallico tornito coordinato ai 3 regolatori.
    A 0° punta a sinistra (MONO); a 180° punta a destra (STEREO).
    """
    ss = 2
    S = size * ss
    c = (S - 1) * 0.5
    # Scala in unità identiche allo script originale (LSIZE=120 -> r_hub=17.5, tip=-29.5)
    px_per_u = S / 120.0

    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    dx = (xx - c) / px_per_u
    dy = (yy - c) / px_per_u
    r = np.hypot(dx, dy)
    ang = np.arctan2(dy, dx)

    lx, ly, lz = -0.46, -0.68, 0.57
    ln = math.sqrt(lx * lx + ly * ly + lz * lz)
    lx, ly, lz = lx / ln, ly / ln, lz / ln
    hx, hy, hz = lx, ly, lz + 1.0
    hn = math.sqrt(hx * hx + hy * hy + hz * hz)
    hx, hy, hz = hx / hn, hy / hn, hz / hn

    # Profilo goccia CONTINUO (inviluppo convesso esatto: cerchio mozzo r=17.4 in (0,0) + cerchio punta r=3.8 in (-26.5,0))
    r_big = 17.4
    r_tip = 3.8
    L = 26.5
    sin_a = (r_big - r_tip) / L
    cos_a = math.sqrt(max(1e-6, 1.0 - sin_a * sin_a))
    # u cresce verso la punta (-X), v = |dy|
    u = -dx
    v = np.abs(dy)
    d_big = np.hypot(u, v) - r_big
    d_tip = np.hypot(u - L, v) - r_tip
    # Distanza dalla retta tangente esterna comune ai due cerchi (negativa all'interno del cono)
    d_side = v * cos_a + u * sin_a - r_big
    # Parametro proiezione lungo il fianco conico: tra il punto di tangenza su big e su tip
    u_tan_big = r_big * sin_a
    u_tan_tip = L + r_tip * sin_a
    # Inviluppo convesso esatto = min tra i due cerchi e la zona conica compresa tra i punti di tangenza
    in_cone_band = (u >= u_tan_big) & (u <= u_tan_tip) & (v <= r_big)
    sdf_cone = np.where(in_cone_band, np.maximum(d_side, -r_big), 1e6)
    # Per evitare che il semispazio d_side tagli fuori la banda, usiamo i 3 pezzi esatti:
    # u < u_tan_big -> d_big; u > u_tan_tip -> d_tip; in mezzo -> d_side (ma non più lontano di d_big/d_tip)
    proj_s = u * cos_a - v * sin_a  # coordinata tangenziale lungo il lato
    s0 = 0.0
    s1 = L * cos_a
    sdf = np.where(
        proj_s <= s0,
        d_big,
        np.where(proj_s >= s1, d_tip, d_side)
    )
    # Altezza bombata continua e setosa (0 sul bordo, 1 al centro)
    t_loc = np.clip(u / L, 0.0, 1.0)
    r_loc = r_big * (1.0 - t_loc) + r_tip * t_loc
    depth = np.clip(-sdf, 0.0, r_loc)
    h_raw = np.clip(depth / np.maximum(r_loc, 1.5), 0.0, 1.0)
    h = np.sqrt(np.clip(h_raw * (2.0 - h_raw), 0.0, 1.0)) * (1.0 - 0.24 * t_loc)

    # Alpha anti-alias analitico super pulito dall'SDF
    aa_u = 1.1 / px_per_u
    alpha = np.clip((0.0 - sdf) / (2.0 * aa_u) + 0.5, 0.0, 1.0)

    # Normali lisciate dal campo di altezza continuo
    h_smooth = cv2.GaussianBlur(h.astype(np.float32), (11, 11), 2.2)
    gy, gx = np.gradient(h_smooth)
    nx = -gx * 9.5
    ny = -gy * 9.5
    nz = np.ones_like(nx)
    nlen = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / nlen, ny / nlen, nz / nlen

    ndotl = np.clip(nx * lx + ny * ly + nz * lz, 0.0, 1.0)
    spec = np.clip(nx * hx + ny * hy + nz * hz, 0.0, 1.0) ** 26

    # Bachelite avorio/crema lucida calda (stessa famiglia della plancia e dei puntatori)
    body_base = np.array([206.0, 198.0, 165.0], dtype=np.float32)
    rgb = (
        body_base * (0.45 + 0.63 * ndotl)[..., None]
        + np.array([76.0, 74.0, 60.0], dtype=np.float32) * spec[..., None]
    )
    edge_dark = np.clip(h * 2.5, 0.60, 1.0)
    rgb *= edge_dark[..., None]

    # Sottile cresta luminosa continua sul beccuccio
    crest_beak = np.exp(-((dy / 1.9) ** 2)) * np.clip((-dx - 13.5) / 3.5, 0.0, 1.0) * np.clip((26.5 + dx) / 3.5, 0.0, 1.0)
    rgb += np.array([30.0, 29.0, 22.0], dtype=np.float32) * crest_beak[..., None]

    # Medaglione metallico tornito concentrico al centro (r=12.4) coordinato ai 3 regolatori
    r_med = 12.2
    r_ring_out = 13.1
    def smoothstep(e0, e1, x):
        tt = np.clip((x - e0) / max(e1 - e0, 1e-6), 0.0, 1.0)
        return tt * tt * (3.0 - 2.0 * tt)

    # Gola incassata tra corpo crema e medaglione
    m_ring = 1.0 - smoothstep(r_ring_out - 0.6, r_ring_out + 0.6, r)
    m_med = 1.0 - smoothstep(r_med - 0.5, r_med + 0.5, r)
    rgb = rgb * (1.0 - m_ring * 0.72)[..., None] + np.array([32.0, 31.0, 24.0]) * (m_ring * 0.72)[..., None]

    rn = np.clip(r / r_med, 0.0, 1.0)
    lathe = 0.6 * np.sin(rn * 34.0 * math.pi) + 0.4 * np.sin(rn * 72.0 * math.pi)
    aniso = (0.5 + 0.5 * np.cos(2.0 * (ang + 0.72))) ** 2.2
    dir_g = np.clip(0.55 - 0.35 * (dx / r_med) - 0.42 * (dy / r_med), 0.1, 1.0)
    col_med = (
        np.array([92.0, 90.0, 74.0], dtype=np.float32) * (0.50 + 0.48 * dir_g + 0.25 * aniso + 0.06 * lathe)[..., None]
        + np.array([48.0, 46.0, 36.0], dtype=np.float32) * (aniso * rn * dir_g)[..., None]
    )
    # Micro-bordino champagne attorno al medaglione
    rim_med = np.exp(-((r - (r_med - 0.75)) / 0.55) ** 2)
    col_med += np.array([58.0, 56.0, 46.0], dtype=np.float32) * (rim_med * (0.4 + 0.6 * dir_g))[..., None]

    rgb = rgb * (1.0 - m_med)[..., None] + col_med * m_med[..., None]

    rgba = np.dstack([
        np.clip(rgb, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ])
    return Image.fromarray(rgba, mode="RGBA").resize((size, size), Image.Resampling.LANCZOS)


def render_tone_thumb(size: int = 192) -> Image.Image:
    """Cursore slitta TONE 3D HD in bachelite avorio-crema fresata con 3 tacche antiscivolo nitide."""
    ss = 2
    S = size * ss
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    ux = (xx - (S - 1) * 0.5) / (S * 0.44)
    uy = (yy - (S - 1) * 0.5) / (S * 0.36)

    # Rettangolo arrotondato SDF
    bx, by, br = 0.86, 0.82, 0.22
    qx = np.maximum(np.abs(ux) - (bx - br), 0.0)
    qy = np.maximum(np.abs(uy) - (by - br), 0.0)
    sdf = np.hypot(qx, qy) - br
    alpha = np.clip((0.02 - sdf) * 26.0, 0.0, 1.0)

    # Profilo bombato + 3 scanalature orizzontali nitide
    edge_h = np.clip(-sdf / 0.28, 0.0, 1.0)
    bevel = np.sqrt(np.clip(edge_h * (2.0 - edge_h), 0.0, 1.0))

    # Scanalatura centrale più marcata (indicatore scuro) + 2 grip sopra e sotto
    g_mid = np.exp(-((uy / 0.095) ** 2)) * np.clip(1.0 - (np.abs(ux) / 0.72) ** 6, 0.0, 1.0)
    g_top = np.exp(-(((uy + 0.34) / 0.065) ** 2)) * np.clip(1.0 - (np.abs(ux) / 0.68) ** 6, 0.0, 1.0)
    g_bot = np.exp(-(((uy - 0.34) / 0.065) ** 2)) * np.clip(1.0 - (np.abs(ux) / 0.68) ** 6, 0.0, 1.0)

    # Luce dall'alto-sinistra
    lit = np.clip(0.76 - 0.14 * ux - 0.26 * uy, 0.32, 1.15) * (0.64 + 0.36 * bevel)
    base = np.array([216.0, 206.0, 174.0], dtype=np.float32)
    rgb = base * lit[..., None]

    # Riflesso nitido sul bordo superiore smussato
    top_hi = np.exp(-(((uy + 0.64) / 0.12) ** 2)) * np.clip(1.0 - (np.abs(ux) / 0.78) ** 4, 0.0, 1.0)
    rgb += np.array([48.0, 46.0, 36.0], dtype=np.float32) * top_hi[..., None]

    # Scanalature antiscivolo (ombra dentro + sottile highlight sotto)
    for g_pos, depth in [(-0.34, 0.34), (0.34, 0.34)]:
        g_in = np.exp(-(((uy - g_pos) / 0.055) ** 2)) * np.clip(1.0 - (np.abs(ux) / 0.68) ** 6, 0.0, 1.0)
        g_hl = np.exp(-(((uy - (g_pos + 0.065)) / 0.04) ** 2)) * np.clip(1.0 - (np.abs(ux) / 0.68) ** 6, 0.0, 1.0)
        rgb *= (1.0 - depth * g_in)[..., None]
        rgb += np.array([26.0, 25.0, 19.0], dtype=np.float32) * g_hl[..., None]

    # Tacca centrale incisa scura (linea di lettura precisa)
    rgb = rgb * (1.0 - 0.78 * g_mid)[..., None] + np.array([34.0, 30.0, 22.0]) * (0.78 * g_mid)[..., None]
    mid_hl = np.exp(-(((uy - 0.105) / 0.045) ** 2)) * np.clip(1.0 - (np.abs(ux) / 0.70) ** 6, 0.0, 1.0)
    rgb += np.array([30.0, 28.0, 22.0], dtype=np.float32) * mid_hl[..., None]

    rgba = np.dstack([
        np.clip(rgb, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ])
    return Image.fromarray(rgba, mode="RGBA").resize((size, size), Image.Resampling.LANCZOS)


def build_face_hd():
    """Ricostruisce mini50-face.webp a 2048x1476 partendo dall'originale pulito:
    - pulizia 100% zona MONO/STEREO, 'O' di STEREO e sotto il selettore;
    - enhancement multi-scala delle texture (scocca, griglia, ghiere, manico)
      con maschera protettiva dedicata su TUTTI i testi e sulla scala FM/AM;
    - 7 pulsanti FUNCTIONS HD 2x estratti dalla faccia definita.
    """
    orig = Image.open(SRC).convert("RGBA")
    assert orig.size == (1024, 738), f"Dimensioni sorgente inattese: {orig.size}"

    # 1) Upscale 2x pulito (LANCZOS su RGB + alpha separati per zero fringe sul bordo)
    orig_np = np.array(orig)
    rgb_2x = cv2.resize(orig_np[:, :, :3], (2048, 1476), interpolation=cv2.INTER_LANCZOS4)
    alpha_2x = cv2.resize(orig_np[:, :, 3], (2048, 1476), interpolation=cv2.INTER_LANCZOS4)

    # 2) Pulizia statica a 2048x1476 (coordinate 2x precise)
    face_pil = Image.fromarray(np.dstack([rgb_2x, alpha_2x]), mode="RGBA")

    # 2a) Pulisci lancetta rossa statica nella fessura TUNING SCALE (x=1382..1418, y=572..732)
    slot_clean = face_pil.crop((1382, 750, 1418, 890))
    slot_patch = slot_clean.resize((36, 164), Image.Resampling.BICUBIC)
    slot_mask = Image.new("L", (36, 164), 255)
    smd = ImageDraw.Draw(slot_mask)
    for i in range(12):
        a = int(255 * (i + 1) / 13)
        smd.line([(0, i), (35, i)], fill=a)
        smd.line([(0, 163 - i), (35, 163 - i)], fill=a)
    face_pil.paste(slot_patch, (1382, 572), slot_mask)

    # 2b) Pulisci pomellino statico in cima alla fessura TONE (x=1568..1618, y=428..496)
    tone_strip = face_pil.crop((1568, 504, 1618, 560))
    tone_patch = tone_strip.resize((50, 48), Image.Resampling.BICUBIC)
    t_mask = Image.new("L", (50, 48), 255)
    tmd = ImageDraw.Draw(t_mask)
    for i in range(8):
        a = int(255 * (i + 1) / 9)
        tmd.line([(0, i), (49, i)], fill=a)
        tmd.line([(0, 47 - i), (49, 47 - i)], fill=a)
        tmd.line([(i, 0), (i, 47)], fill=a)
        tmd.line([(49 - i, 0), (49 - i, 47)], fill=a)
    face_pil.paste(tone_patch, (1568, 448), t_mask)
    cream_above = face_pil.crop((1568, 400, 1618, 428)).resize((50, 28), Image.Resampling.BICUBIC)
    ca_mask = Image.new("L", (50, 28), 255).filter(ImageFilter.GaussianBlur(3.0))
    face_pil.paste(cream_above, (1568, 428), ca_mask)

    # 2c) Pulizia CHIRURGICA completa della zona MONO / STEREO + sotto il selettore + 'O' di STEREO
    face_rgb = np.array(face_pil.convert("RGB"))
    gray = cv2.cvtColor(face_rgb, cv2.COLOR_RGB2GRAY)

    # Campiona SOLO pixel 100% crema pulito attorno all'intera area tra TONE e cornice TUNING
    sample_mask = np.zeros((1476, 2048), dtype=bool)
    sample_mask[618:632, 1550:1886] = True   # fascia pulita sotto TONE
    sample_mask[740:804, 1530:1592] = True   # fascia pulita sotto MONO (a sx della vecchia ombra)
    sample_mask[740:804, 1812:1892] = True   # fascia pulita sotto STEREO
    sample_mask[644:668, 1532:1615] = True   # fascia pulita sopra MONO
    sample_mask[644:668, 1816:1892] = True   # fascia pulita sopra STEREO

    sy_idx, sx_idx = np.where(sample_mask)
    # Piano bilineare liscio (4 parametri -> zero ondulazioni, si fonde al 100% col pannello!)
    nx_s = (sx_idx - 1720.0) / 200.0
    ny_s = (sy_idx - 710.0) / 120.0
    A = np.column_stack([np.ones_like(nx_s), nx_s, ny_s, nx_s * ny_s])
    coeffs = np.linalg.lstsq(A, face_rgb[sy_idx, sx_idx].astype(np.float64), rcond=None)[0]

    # Valuta la superficie perfetta sull'intera fascia tra TONE e TUNING (x=1510..1926, y=604..840)
    ry0, ry1, rx0, rx1 = 604, 840, 1510, 1926
    gy, gx = np.mgrid[ry0:ry1, rx0:rx1].astype(np.float64)
    gnx = (gx - 1720.0) / 200.0
    gny = (gy - 710.0) / 120.0
    pred = (
        coeffs[0][None, None, :]
        + coeffs[1][None, None, :] * gnx[..., None]
        + coeffs[2][None, None, :] * gny[..., None]
        + coeffs[3][None, None, :] * (gnx * gny)[..., None]
    )
    rng = np.random.default_rng(488)
    pred = np.clip(pred + rng.normal(0.0, 1.35, pred.shape), 0, 255).astype(np.float32)

    # Maschera ampia e sfumatissima su tutta la vecchia levetta + alone superiore (y=626) + ombra inferiore (y=802)
    # Lascia intatti M-O-N (a sx di x=1608) e tutto STEREO (a dx di x=1800)
    clean_m = np.zeros((ry1 - ry0, rx1 - rx0), dtype=np.float32)
    cv2.ellipse(clean_m, (1712 - rx0, 712 - ry0), (96, 86), 0, 0, 360, 1.0, -1)
    cv2.rectangle(clean_m, (1614 - rx0, 634 - ry0), (1792 - rx0, 796 - ry0), 1.0, -1)
    cv2.ellipse(clean_m, (1734 - rx0, 798 - ry0), (62, 22), 0, 0, 360, 1.0, -1)
    # Rispetta la cornice cromata di TUNING in basso (r_tuning ~ 178px dal centro 1748, 1004)
    dist_tune = np.hypot(gx - 1748.0, gy - 1004.0)
    keep_tune_ring = np.clip((dist_tune - 178.0) / 14.0, 0.0, 1.0).astype(np.float32)
    clean_m = cv2.GaussianBlur(clean_m, (55, 55), 0) * keep_tune_ring
    clean_m_3 = clean_m[..., None]

    sub_orig = face_rgb[ry0:ry1, rx0:rx1].astype(np.float32)
    sub_out = sub_orig * (1.0 - clean_m_3) + pred * clean_m_3

    # Ripristina l'inchiostro della N (x=1590..1612) e la 2ª "O" pulita di MONO (x=1614..1640)
    ink_col = np.array([28.0, 24.0, 16.0], dtype=np.float32)
    n_orig_g = gray[676:714, 1590:1612].astype(np.float32)
    n_bg_g = cv2.cvtColor(pred[676 - ry0:714 - ry0, 1590 - rx0:1612 - rx0].astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    n_dark = np.clip((n_bg_g - n_orig_g - 24.0) / 44.0, 0.0, 1.0)[..., None]
    sub_out[676 - ry0:714 - ry0, 1590 - rx0:1612 - rx0] = (
        sub_out[676 - ry0:714 - ry0, 1590 - rx0:1612 - rx0] * (1.0 - n_dark) + ink_col * n_dark
    )

    o_src_g = gray[676:714, 1562:1588].astype(np.float32)
    o_bg_g = cv2.cvtColor(pred[676 - ry0:714 - ry0, 1562 - rx0:1588 - rx0].astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32)
    o_dark = np.clip((o_bg_g - o_src_g - 22.0) / 44.0, 0.0, 1.0)[..., None]
    lx0, ly0 = 1614 - rx0, 676 - ry0
    sub_out[ly0:ly0 + 38, lx0:lx0 + 26] = (
        sub_out[ly0:ly0 + 38, lx0:lx0 + 26] * (1.0 - o_dark) + ink_col * o_dark
    )

    face_rgb[ry0:ry1, rx0:rx1] = np.clip(sub_out, 0, 255).astype(np.uint8)

    # 3) Definizione / enhancement multi-scala di TUTTA la radio con MASCHERA DI PROTEZIONE TESTI
    # Prima creiamo una maschera morbida (1.0 = testo/scala protetta, 0.0 = scocca/griglia/ghiere)
    text_mask = np.zeros((1476, 2048), dtype=np.float32)
    PROTECT_BOXES = [
        (1275, 420, 1502, 1040),  # intera finestra TUNING SCALE + numeri FM/AM + scritta TUNING SCALE
        (1515, 575, 1845, 636),   # scritte TONE e TONE
        (1518, 662, 1652, 728),   # scritta MONO
        (1790, 662, 1922, 728),   # scritta STEREO
        (315, 1185, 520, 1265),   # scritta VOLUME
        (1620, 1185, 1845, 1265), # scritta TUNING
        (560, 1118, 1510, 1280),  # FUNCTIONS + 7 tasti + etichette POWER..CAST
        (415, 320, 1410, 385),    # micro-icone superiori sopra la griglia
    ]
    for x0, y0, x1, y1 in PROTECT_BOXES:
        cv2.rectangle(text_mask, (x0, y0), (x1, y1), 1.0, -1)
    text_mask = cv2.GaussianBlur(text_mask, (31, 31), 0)[..., None]

    # 3a) Percorso SUPERFICI (scocca ocra, cornice verde, griglia speaker, manico cromato, ghiere):
    # - bilateral leggero per ripulire gli artefatti WebP dell'originale preservando tutti gli spigoli
    clean_surf = cv2.bilateralFilter(face_rgb, d=5, sigmaColor=24, sigmaSpace=24).astype(np.float32)
    # - Clarity medio-raggio (dà volume 3D alla plastica lucida, al manico e alle stecche della griglia)
    blur_mid = cv2.GaussianBlur(clean_surf, (0, 0), sigmaX=7.5)
    clarity = clean_surf + 0.24 * (clean_surf - blur_mid)
    # - Micro-detail sharpening fine (stecche metalliche, ghiere, profili nitidi e croccanti)
    blur_fine = cv2.GaussianBlur(clarity, (0, 0), sigmaX=1.55)
    surf_hd = clarity + 0.52 * (clarity - blur_fine)
    # - Micro-contrasto locale delicato in spazio LAB (solo canale L, colori 100% fedeli!)
    surf_u8 = np.clip(surf_hd, 0, 255).astype(np.uint8)
    lab = cv2.cvtColor(surf_u8, cv2.COLOR_RGB2LAB)
    clahe = cv2.createCLAHE(clipLimit=1.35, tileGridSize=(12, 12))
    l_eq = clahe.apply(lab[:, :, 0])
    lab[:, :, 0] = np.clip(0.68 * lab[:, :, 0] + 0.32 * l_eq, 0, 255).astype(np.uint8)
    surf_hd = cv2.cvtColor(lab, cv2.COLOR_LAB2RGB).astype(np.float32)

    # 3b) Percorso TESTI & SCALA (protetto: solo leggerissima nitidezza fine senza deformare i tratti!)
    orig_f = face_rgb.astype(np.float32)
    blur_txt = cv2.GaussianBlur(orig_f, (0, 0), sigmaX=1.15)
    txt_hd = orig_f + 0.30 * (orig_f - blur_txt)

    # Combina superfici HD + testi protetti
    final_rgb = surf_hd * (1.0 - text_mask) + txt_hd * text_mask
    final_rgb = np.clip(final_rgb, 0, 255).astype(np.uint8)

    # 4) Estrai i 7 tasti FUNCTIONS in HD 2x PRIMA di disegnare le feritoie scure sotto di essi
    BUTTONS_1X = {
        "power":  (293, 581, 351, 613),
        "pause":  (365, 581, 423, 613),
        "fm":     (436, 581, 491, 613),
        "am":     (497, 581, 553, 613),
        "chdown": (561, 581, 618, 613),
        "chup":   (626, 581, 681, 613),
        "cast":   (687, 581, 742, 613),
    }
    face_before_slots = Image.fromarray(np.dstack([final_rgb, alpha_2x]), mode="RGBA")
    for bname, (x0, y0, x1, y1) in BUTTONS_1X.items():
        bcrop = face_before_slots.crop((x0 * 2, y0 * 2, x1 * 2, y1 * 2)).copy()
        # Leggerissima nitidezza sui simboli dei tasti
        b_np = np.array(bcrop)
        b_rgb = b_np[:, :, :3].astype(np.float32)
        b_blur = cv2.GaussianBlur(b_rgb, (0, 0), sigmaX=1.0)
        b_np[:, :, :3] = np.clip(b_rgb + 0.35 * (b_rgb - b_blur), 0, 255).astype(np.uint8)
        Image.fromarray(b_np, mode="RGBA").save(OUT / f"mini50-btn-{bname}.png")

    # 5) Uniforma i 3 incavi scuri sotto le manopole (così non traspare mai la vecchia tacca)
    face_out = face_before_slots.copy()

    def paint_dark_well(base, cx, cy, r):
        ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
        dr = ImageDraw.Draw(ov)
        dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(26, 26, 22, 255))
        ov = ov.filter(ImageFilter.GaussianBlur(radius=2.5))
        base.alpha_composite(ov)

    paint_dark_well(face_out, 207 * 2, 507 * 2, 46 * 2)
    paint_dark_well(face_out, 874 * 2, 502 * 2, 46 * 2)
    paint_dark_well(face_out, 882 * 2, 232 * 2, 27 * 2)

    # 6) Piccolissima ombra di appoggio pulita ESATTAMENTE sotto il perno MONO/STEREO (nascosta sotto la levetta, r=24px)
    # ZERO anello grigio sfocato visibile attorno!
    well_ov = Image.new("RGBA", face_out.size, (0, 0, 0, 0))
    wdr = ImageDraw.Draw(well_ov)
    wdr.ellipse((1720 - 24, 702 - 24, 1720 + 24, 702 + 24), fill=(38, 33, 22, 65))
    well_ov = well_ov.filter(ImageFilter.GaussianBlur(radius=4.0))
    face_out.alpha_composite(well_ov)

    # 7) Incavi scuri puliti ESATTAMENTE sotto i 7 tasti FUNCTIONS (non sporgono a riposo!)
    slot_ov = Image.new("RGBA", face_out.size, (0, 0, 0, 0))
    sdr = ImageDraw.Draw(slot_ov)
    for x0, y0, x1, y1 in BUTTONS_1X.values():
        sdr.rounded_rectangle((x0 * 2 + 1, y0 * 2 + 1, x1 * 2 - 1, y1 * 2 - 1), radius=6, fill=(18, 16, 12, 235))
    face_out.alpha_composite(slot_ov)

    face_out.save(OUT / "mini50-face.webp", format="WEBP", quality=93, method=6)
    return face_out


def main():
    print("1/5 Generazione manopole HD unificate (VOLUME, TUNING, TONE)...")
    knob_big = render_vintage_knob(512, small=False)
    knob_big.save(OUT / "mini50-vol-spin.png")
    knob_big.save(OUT / "mini50-tune-spin.png")
    knob_tone = render_vintage_knob(384, small=True)
    knob_tone.save(OUT / "mini50-tone-spin.png")

    print("2/5 Generazione levetta MONO/STEREO 3D HD e cursore TONE...")
    lever = render_mono_lever(384)
    lever.save(OUT / "mini50-mono-lever.png")
    thumb = render_tone_thumb(192)
    thumb.save(OUT / "mini50-tone-thumb.png")

    print("3/5 Costruzione faccia 2048x1476 HD + pulizia MONO/STEREO + protezione testi...")
    face = build_face_hd()

    print("4/5 Composizione anteprima e miniatura thumb...")
    comp = face.copy()
    # Composita i 7 tasti + manopole + levetta + thumb per verificare il risultato finale
    BUTTONS_1X = {
        "power":  (293, 581, 351, 613),
        "pause":  (365, 581, 423, 613),
        "fm":     (436, 581, 491, 613),
        "am":     (497, 581, 553, 613),
        "chdown": (561, 581, 618, 613),
        "chup":   (626, 581, 681, 613),
        "cast":   (687, 581, 742, 613),
    }
    for bname, (x0, y0, x1, y1) in BUTTONS_1X.items():
        b_im = Image.open(OUT / f"mini50-btn-{bname}.png").convert("RGBA")
        comp.alpha_composite(b_im, (x0 * 2, y0 * 2))

    # Posizioni esatte da radio.css (in pixel 2048x1476):
    # volSpin: left 13.574%+11.765%*13.281%, size 13.281%*0.7647 -> ~208px
    def paste_rot(base, spr, cx, cy, diam, deg):
        s = spr.resize((diam, diam), Image.Resampling.LANCZOS).rotate(-deg, resample=Image.Resampling.BICUBIC, expand=False)
        base.alpha_composite(s, (int(round(cx - diam / 2)), int(round(cy - diam / 2))))

    paste_rot(comp, knob_big, 207 * 2, 507 * 2, 208, -28)
    paste_rot(comp, knob_big, 874 * 2, 502 * 2, 208, 32)
    paste_rot(comp, knob_tone, 882 * 2, 232 * 2, 128, 36)
    paste_rot(comp, lever, 860 * 2, 351 * 2, 240, 180)
    th_s = thumb.resize((49, 49), Image.Resampling.LANCZOS)
    comp.alpha_composite(th_s, (int(792 * 2 - 24), int(252 * 2 - 24)))

    # Salva miniatura aggiornata
    thumb_bg = Image.new("RGB", comp.size, (22, 18, 14))
    thumb_bg.paste(comp, (0, 0), comp)
    thumb_bg.resize((320, 231), Image.Resampling.LANCZOS).save(OUT / "mini50-thumb.jpg", quality=90)

    # Salva preview diagnostiche per ispezione visiva immediata
    comp.save(Path("scripts/_preview_mini50_full.png"))
    comp.crop((1440, 300, 2020, 1340)).save(Path("scripts/_preview_mini50_right.png"))
    comp.crop((150, 760, 820, 1320)).save(Path("scripts/_preview_mini50_vol.png"))
    print("5/5 Completato!")


if __name__ == "__main__":
    main()
