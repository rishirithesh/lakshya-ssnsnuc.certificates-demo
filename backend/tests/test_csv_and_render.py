import io
import zipfile
from pathlib import Path

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.models.schemas import CanvasElement, ElementType, ExportFormat
from app.services import csv_service, render_engine


def test_parse_csv_headers_and_rows():
    csv_path = Path(__file__).resolve().parents[2] / "sample-data" / "participants.csv"
    raw = csv_path.read_bytes()
    df, result = csv_service.import_csv(raw, [])
    assert result.row_count == 6
    assert "name" in result.columns
    assert isinstance(result.preview_rows, list)


def test_parse_excel_multi_sheet():
    buf = io.BytesIO()
    with pd.ExcelWriter(buf, engine="openpyxl") as writer:
        pd.DataFrame([{"Full Name": "Aarav", "Event": "Hackathon"}]).to_excel(
            writer, index=False, sheet_name="Participants"
        )
        pd.DataFrame([{"Full Name": "Meera", "Event": "Hackathon", "Position": "Winner"}]).to_excel(
            writer, index=False, sheet_name="Winners"
        )

    df1, res1 = csv_service.import_tabular(buf.getvalue(), [], filename="roster.xlsx")
    assert res1.sheet_names == ["Participants", "Winners"]
    assert res1.selected_sheet == "Participants"
    assert res1.columns == ["full_name", "event"]
    assert df1.iloc[0]["full_name"] == "Aarav"

    df2, res2 = csv_service.import_tabular(
        buf.getvalue(), [], filename="roster.xlsx", sheet_name="Winners"
    )
    assert res2.selected_sheet == "Winners"
    assert "position" in res2.columns
    assert df2.iloc[0]["full_name"] == "Meera"


def test_render_certificate_multiline_and_combined_pdf():
    tpl_path = Path(__file__).resolve().parents[2] / "templates" / "sample-certificate.png"
    assert tpl_path.exists()

    el = CanvasElement(
        type=ElementType.TEXT,
        x=100,
        y=100,
        width=500,
        height=140,
        content="Hello {{name}}\nWelcome to {{event}}",
        font_size=36,
        letter_spacing=1.5,
    )

    img = render_engine.render_certificate(
        template_path=tpl_path,
        elements=[el],
        row={"name": "Test User", "event": "SSN Tech Fest"},
        assets_root=tpl_path.parent,
    )

    assert img.width > 0 and img.height > 0
    png_bytes = render_engine.image_to_png_bytes(img)
    assert png_bytes[:8] == b"\x89PNG\r\n\x1a\n"

    writer = render_engine.CombinedPdfWriter()
    writer.add_image(img)
    writer.add_image(img)
    pdf_bytes = writer.finish()
    assert pdf_bytes[:4] == b"%PDF"


def test_api_end_to_end_excel_and_generation():
    client = TestClient(app)

    # Create demo project and verify starter templates + brand assets exist
    starters = client.get("/api/starter-templates")
    assert starters.status_code == 200
    assert len(starters.json()) >= 2

    brands = client.get("/api/brand-assets")
    assert brands.status_code == 200
    assert len(brands.json()) == 2

    demo = client.post("/api/projects/demo")
    assert demo.status_code == 201
    pid = demo.json()["id"]

    try:
        # Upload an Excel file to the project
        buf = io.BytesIO()
        with pd.ExcelWriter(buf, engine="openpyxl") as writer:
            pd.DataFrame(
                [
                    {"Name": "Kavya", "Event": "AI Workshop", "Position": "Winner", "Department": "CSE", "Date": "2026"},
                    {"Name": "Vikram", "Event": "AI Workshop", "Position": "Participant", "Department": "IT", "Date": "2026"},
                ]
            ).to_excel(writer, index=False, sheet_name="Sheet1")

        up = client.post(
            f"/api/projects/{pid}/csv",
            files={"file": ("participants.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
        )
        assert up.status_code == 200
        assert up.json()["row_count"] == 2

        # Download Excel template
        tpl_dl = client.get(f"/api/projects/{pid}/csv/template?format=xlsx")
        assert tpl_dl.status_code == 200

        # Preview & single export
        prev = client.get(f"/api/projects/{pid}/preview/0")
        assert prev.status_code == 200

        single = client.get(f"/api/projects/{pid}/export-single/0?format=pdf&filename_field=name")
        assert single.status_code == 200
        assert single.content[:4] == b"%PDF"

        # Generate combined PDF
        gen_pdf = client.post(
            f"/api/projects/{pid}/generate",
            json={"format": ExportFormat.COMBINED_PDF.value, "row_indices": [0, 1]},
        )
        assert gen_pdf.status_code == 200
        job_id = gen_pdf.json()["job_id"]
        dl_pdf = client.get(f"/api/projects/{pid}/generate/{job_id}/download")
        assert dl_pdf.status_code == 200
        assert dl_pdf.content[:4] == b"%PDF"

        # Generate ZIP of PNGs
        gen_zip = client.post(
            f"/api/projects/{pid}/generate",
            json={"format": ExportFormat.ZIP_PNG.value, "filename_field": "name"},
        )
        assert gen_zip.status_code == 200
        zip_job = gen_zip.json()["job_id"]
        dl_zip = client.get(f"/api/projects/{pid}/generate/{zip_job}/download")
        assert dl_zip.status_code == 200
        with zipfile.ZipFile(io.BytesIO(dl_zip.content)) as zf:
            names = sorted(zf.namelist())
            assert names == ["Kavya.png", "Vikram.png"]
    finally:
        client.delete(f"/api/projects/{pid}")
