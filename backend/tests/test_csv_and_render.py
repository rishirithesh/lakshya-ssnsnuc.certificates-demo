import io
from pathlib import Path

import pytest

from app.services import csv_service, render_engine
from app.models.schemas import CanvasElement, ElementType


def test_parse_csv_headers_and_rows():
    csv_path = Path(__file__).resolve().parents[2] / "sample-data" / "participants.csv"
    raw = csv_path.read_bytes()
    df, result = csv_service.import_csv(raw, [])
    assert result.row_count == 6
    assert "name" in result.columns
    assert isinstance(result.preview_rows, list)


def test_render_certificate_basic(tmp_path):
    # Use the sample template and a simple text element
    tpl_path = Path(__file__).resolve().parents[2] / "templates" / "sample-certificate.png"
    assert tpl_path.exists()

    el = CanvasElement(
        type=ElementType.TEXT,
        x=100,
        y=100,
        width=400,
        height=80,
        content="Hello {{name}}",
        font_size=36,
    )

    img = render_engine.render_certificate(
        template_path=tpl_path,
        elements=[el],
        row={"name": "Test User"},
        assets_root=tpl_path.parent,
    )

    assert img.width > 0 and img.height > 0
    # round-trip to bytes
    data = render_engine.image_to_png_bytes(img)
    assert isinstance(data, (bytes, bytearray))
