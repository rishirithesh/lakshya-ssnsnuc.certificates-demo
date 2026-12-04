"""
Certificate rendering engine.

This is the core of the product: takes a template image + a list of
CanvasElements (with {{placeholder}} tokens) + one participant's data row,
and composites a final certificate image using Pillow, per the architecture
spec ("Certificate Rendering: Pillow, ReportLab").

Design notes:
- All coordinates in CanvasElement are stored in the SAME pixel space as the
  template image (i.e. the frontend editor works against the template's
  natural resolution), so no scaling math is needed here — the frontend is
  responsible for scaling its on-screen canvas to/from natural pixels. This
  keeps the renderer a straightforward source of truth and avoids drift
  between preview and final output.
- Text rendering supports wrapping, alignment, rotation, and basic
  bold/italic via font file selection.
- PDF export wraps the rendered PNG using ReportLab so each certificate is a
  single full-page PDF (this matches "Individual PDFs" export option).
"""
from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Dict, Any, List, Optional

from PIL import Image, ImageDraw, ImageFont
from reportlab.pdfgen import canvas as pdf_canvas
from reportlab.lib.utils import ImageReader

from app.config import FONTS_DIR
from app.models.schemas import CanvasElement, ElementType, TextAlign

PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")

# Bundled fonts. We ship DejaVu Sans (permissively licensed, wide unicode
# coverage) as the default so certificates render consistently across any
# host OS without depending on system fonts being present.
_FONT_FILES = {
    ("DejaVuSans", "normal", "normal"): "DejaVuSans.ttf",
    ("DejaVuSans", "bold", "normal"): "DejaVuSans-Bold.ttf",
    ("DejaVuSans", "normal", "italic"): "DejaVuSans-Oblique.ttf",
    ("DejaVuSans", "bold", "italic"): "DejaVuSans-BoldOblique.ttf",
    ("DejaVuSerif", "normal", "normal"): "DejaVuSerif.ttf",
    ("DejaVuSerif", "bold", "normal"): "DejaVuSerif-Bold.ttf",
    ("DejaVuSerif", "normal", "italic"): "DejaVuSerif-Italic.ttf",
    ("DejaVuSerif", "bold", "italic"): "DejaVuSerif-BoldItalic.ttf",
}

_font_cache: Dict[tuple, ImageFont.FreeTypeFont] = {}


def _resolve_font(family: str, weight: str, style: str, size: int) -> ImageFont.FreeTypeFont:
    key = (family, weight, style, size)
    if key in _font_cache:
        return _font_cache[key]

    filename = _FONT_FILES.get((family, weight, style))
    if filename is None:
        # Fall back to normal/normal of the same family, then to DejaVuSans.
        filename = _FONT_FILES.get((family, "normal", "normal")) or "DejaVuSans.ttf"

    font_path = FONTS_DIR / filename
    try:
        if font_path.exists():
            font = ImageFont.truetype(str(font_path), size=size)
        else:
            font = ImageFont.load_default()
    except Exception:
        font = ImageFont.load_default()

    _font_cache[key] = font
    return font


def resolve_placeholders(text: str, row: Dict[str, Any]) -> str:
    """Replace every {{key}} in text with row[key]; leaves unknown keys as-is
    but visibly marked so missing-data mistakes are obvious in preview
    rather than silently vanishing."""

    def _sub(match: re.Match) -> str:
        key = match.group(1)
        if key in row:
            val = row[key]
            return "" if val is None else str(val)
        return match.group(0)  # keep literal {{key}} so it's obviously unmapped

    return PLACEHOLDER_RE.sub(_sub, text)


def _wrap_text(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont,
    max_width: float,
    letter_spacing: float = 0.0,
) -> List[str]:
    paragraphs = text.split("\n")
    if max_width <= 0:
        return paragraphs

    lines: List[str] = []
    for para in paragraphs:
        if para == "":
            lines.append("")
            continue
        words = para.split(" ")
        current = ""
        for word in words:
            candidate = f"{current} {word}".strip() if current else word
            w = _measure_text_width(draw, candidate, font, letter_spacing)
            if w <= max_width or not current:
                current = candidate
            else:
                lines.append(current)
                current = word
        if current:
            lines.append(current)
    return lines


def _measure_text_width(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont,
    letter_spacing: float = 0.0,
) -> float:
    if not text:
        return 0.0
    if letter_spacing and letter_spacing != 0:
        total = 0.0
        for idx, ch in enumerate(text):
            total += draw.textlength(ch, font=font)
            if idx < len(text) - 1:
                total += letter_spacing
        return total
    return float(draw.textlength(text, font=font))


def _draw_text_element(base: Image.Image, el: CanvasElement, row: Dict[str, Any]) -> None:
    resolved = resolve_placeholders(el.content, row)
    if resolved == "":
        return

    font = _resolve_font(el.font_family, el.font_weight, el.font_style, el.font_size)

    # Render onto a transparent layer sized to the element's bounding box
    # (plus generous padding for rotation) so we can rotate the whole block
    # cleanly, then paste it onto the base image at the right position.
    pad = int(max(el.width, el.height) * 0.5) + 20
    layer_w = int(el.width) + pad * 2
    layer_h = int(el.height) + pad * 2
    layer = Image.new("RGBA", (layer_w, layer_h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)

    lines = _wrap_text(draw, resolved, font, el.width, el.letter_spacing)

    # Compute total text block height for vertical centering within el.height
    ascent, descent = font.getmetrics()
    line_h = (ascent + descent) * el.line_height
    total_h = line_h * len(lines)
    start_y = pad + max(0, (el.height - total_h) / 2)

    color = _hex_to_rgba(el.color, el.opacity)

    for i, line in enumerate(lines):
        line_w = _measure_text_width(draw, line, font, el.letter_spacing)
        if el.align == TextAlign.CENTER or el.align == "center":
            x = pad + (el.width - line_w) / 2
        elif el.align == TextAlign.RIGHT or el.align == "right":
            x = pad + (el.width - line_w)
        else:
            x = pad
        y = start_y + i * line_h
        if el.letter_spacing and el.letter_spacing != 0:
            _draw_text_with_spacing(draw, (x, y), line, font, color, el.letter_spacing)
        else:
            draw.text((x, y), line, font=font, fill=color)

    if el.rotation:
        layer = layer.rotate(-el.rotation, resample=Image.BICUBIC, expand=False)

    paste_x = int(el.x - pad)
    paste_y = int(el.y - pad)
    base.alpha_composite(layer, (paste_x, paste_y))


def _draw_text_with_spacing(draw, xy, text, font, fill, spacing):
    x, y = xy
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + spacing


def _hex_to_rgba(hex_color: str, opacity: float) -> tuple:
    hex_color = hex_color.lstrip("#")
    if len(hex_color) == 3:
        hex_color = "".join(c * 2 for c in hex_color)
    r = int(hex_color[0:2], 16)
    g = int(hex_color[2:4], 16)
    b = int(hex_color[4:6], 16)
    a = int(max(0, min(1, opacity)) * 255)
    return (r, g, b, a)


def _draw_image_element(base: Image.Image, el: CanvasElement, row: Dict[str, Any], assets_root: Path) -> None:
    """
    Image / Signature / Logo elements. `asset_path` is a fixed uploaded
    asset (e.g. a coordinator's signature used for every certificate) unless
    `content` contains a placeholder that resolves to a per-row image path
    (e.g. {{photo}} pointing at a filename column in the CSV) — supports
    both the common "one logo for everyone" and "per-participant photo"
    cases without extra UI complexity.
    """
    path_str: Optional[str] = None
    if el.content:
        resolved = resolve_placeholders(el.content, row)
        if resolved and resolved != el.content:
            path_str = resolved
    if not path_str:
        path_str = el.asset_path

    if not path_str:
        return

    img_path = assets_root / path_str
    if not img_path.exists():
        return

    try:
        overlay = Image.open(img_path).convert("RGBA")
    except Exception:
        return

    overlay = overlay.resize((max(1, int(el.width)), max(1, int(el.height))), Image.LANCZOS)

    if el.opacity < 1.0:
        alpha = overlay.split()[3].point(lambda p: int(p * el.opacity))
        overlay.putalpha(alpha)

    if el.rotation:
        overlay = overlay.rotate(-el.rotation, resample=Image.BICUBIC, expand=True)
        # Re-center after expand=True changes the bounding box
        cx = el.x + el.width / 2
        cy = el.y + el.height / 2
        paste_x = int(cx - overlay.width / 2)
        paste_y = int(cy - overlay.height / 2)
    else:
        paste_x = int(el.x)
        paste_y = int(el.y)

    base.alpha_composite(overlay, (paste_x, paste_y))


def render_certificate(
    template_path: Path,
    elements: List[CanvasElement],
    row: Dict[str, Any],
    assets_root: Path,
) -> Image.Image:
    """Render one certificate for one data row. Returns an RGBA PIL Image."""
    base = Image.open(template_path).convert("RGBA")

    # Elements draw in z_index order so overlapping logo/signature/text
    # stacking is deterministic and matches the editor's layer order.
    ordered = sorted(elements, key=lambda e: e.z_index)

    for el in ordered:
        if el.type in (ElementType.TEXT, "text"):
            _draw_text_element(base, el, row)
        elif el.type in (ElementType.IMAGE, ElementType.SIGNATURE, ElementType.LOGO, "image", "signature", "logo"):
            _draw_image_element(base, el, row, assets_root)

    return base


def image_to_pdf_bytes(img: Image.Image) -> bytes:
    """Wrap a rendered certificate image into a single full-page PDF sized
    to the image's pixel dimensions (at 96 DPI), per the 'Individual PDFs'
    export option in the PRD."""
    rgb_img = img.convert("RGB")
    buf = io.BytesIO()

    dpi = 96
    width_pt = rgb_img.width * 72 / dpi
    height_pt = rgb_img.height * 72 / dpi

    c = pdf_canvas.Canvas(buf, pagesize=(width_pt, height_pt))
    c.drawImage(ImageReader(rgb_img), 0, 0, width=width_pt, height=height_pt)
    c.showPage()
    c.save()
    return buf.getvalue()


def image_to_png_bytes(img: Image.Image) -> bytes:
    buf = io.BytesIO()
    img.convert("RGB").save(buf, format="PNG")
    return buf.getvalue()


class CombinedPdfWriter:
    """Streams multiple rendered certificates into one multi-page PDF."""

    def __init__(self) -> None:
        self._buf = io.BytesIO()
        self._canvas: Optional[pdf_canvas.Canvas] = None

    def add_image(self, img: Image.Image) -> None:
        rgb_img = img.convert("RGB")
        dpi = 96
        width_pt = rgb_img.width * 72 / dpi
        height_pt = rgb_img.height * 72 / dpi
        if self._canvas is None:
            self._canvas = pdf_canvas.Canvas(self._buf, pagesize=(width_pt, height_pt))
        else:
            self._canvas.setPageSize((width_pt, height_pt))
        self._canvas.drawImage(ImageReader(rgb_img), 0, 0, width=width_pt, height=height_pt)
        self._canvas.showPage()

    def finish(self) -> bytes:
        if self._canvas is None:
            return b""
        self._canvas.save()
        return self._buf.getvalue()
