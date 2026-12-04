"""
Spreadsheet & CSV import handling (PRD "5. Upload CSV" + Excel support).

Supports .xlsx, .xls, and .csv files using pandas + openpyxl so club
organizers can drop in an Excel sheet directly without converting to CSV.
Column headers are normalized to snake_case so "Full Name" maps to
{{full_name}} automatically.
"""
from __future__ import annotations

import io
import re
from typing import List, Dict, Any, Set, Optional

import pandas as pd
from fastapi import HTTPException

from app.config import MAX_CSV_ROWS
from app.models.schemas import CanvasElement, CsvImportResult

PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")


def extract_placeholders(elements: List[CanvasElement]) -> Set[str]:
    """Scan every text/image/signature/logo element's content for {{var}} tokens."""
    found: Set[str] = set()
    for el in elements:
        if not el.content:
            continue
        found.update(PLACEHOLDER_RE.findall(el.content))
    return found


def _normalize_column(col: Any) -> str:
    """
    Normalize a column header into a placeholder-safe key.
    'Full Name' -> 'full_name', 'Event ' -> 'event'
    """
    text = str(col).strip().lower()
    text = re.sub(r"[^a-z0-9]+", "_", text)
    return text.strip("_") or "column"


def _deduplicate_columns(cols: List[str]) -> List[str]:
    seen: Dict[str, int] = {}
    out: List[str] = []
    for c in cols:
        count = seen.get(c, 0)
        seen[c] = count + 1
        out.append(c if count == 0 else f"{c}_{count + 1}")
    return out


def is_excel_filename(filename: Optional[str]) -> bool:
    name = (filename or "").lower()
    return name.endswith(".xlsx") or name.endswith(".xls")


def parse_csv_bytes(raw: bytes) -> pd.DataFrame:
    """Parse raw CSV bytes into a normalized DataFrame."""
    try:
        # utf-8-sig gracefully strips a BOM if Excel added one.
        df = pd.read_csv(io.BytesIO(raw), encoding="utf-8-sig", dtype=str)
    except UnicodeDecodeError:
        try:
            df = pd.read_csv(io.BytesIO(raw), encoding="latin-1", dtype=str)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Could not parse CSV: {e}")
    except pd.errors.EmptyDataError:
        raise HTTPException(status_code=400, detail="CSV file is empty")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not parse CSV: {e}")

    return _finalize_dataframe(df, label="CSV")


def parse_excel_bytes(
    raw: bytes,
    sheet_name: Optional[str] = None,
) -> tuple[pd.DataFrame, List[str], str]:
    """Parse raw Excel (.xlsx/.xls) bytes into a normalized DataFrame."""
    try:
        xl = pd.ExcelFile(io.BytesIO(raw))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read Excel file: {e}")

    sheet_names = [str(s) for s in xl.sheet_names]
    if not sheet_names:
        raise HTTPException(status_code=400, detail="Excel workbook has no sheets")

    target_sheet = sheet_name if sheet_name and sheet_name in sheet_names else sheet_names[0]
    try:
        df = xl.parse(target_sheet, dtype=str)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not parse sheet '{target_sheet}': {e}")

    return _finalize_dataframe(df, label=f"Excel sheet '{target_sheet}'"), sheet_names, target_sheet


def _finalize_dataframe(df: pd.DataFrame, label: str) -> pd.DataFrame:
    # Drop fully-empty rows & completely unnamed empty columns
    df = df.dropna(how="all")
    if df.empty:
        raise HTTPException(status_code=400, detail=f"{label} has no data rows")

    if len(df) > MAX_CSV_ROWS:
        raise HTTPException(
            status_code=400,
            detail=f"{label} has {len(df)} rows, exceeding the limit of {MAX_CSV_ROWS}",
        )

    df = df.fillna("")
    normalized = [_normalize_column(c) for c in df.columns]
    df.columns = _deduplicate_columns(normalized)
    # Strip trailing ".0" sometimes produced by Excel stringification, keep pure strings clean
    for col in df.columns:
        df[col] = df[col].astype(str).map(lambda v: v.strip())
    return df


def import_tabular(
    raw: bytes,
    elements: List[CanvasElement],
    filename: Optional[str] = None,
    sheet_name: Optional[str] = None,
) -> tuple[pd.DataFrame, CsvImportResult]:
    sheet_names: List[str] = []
    selected_sheet: Optional[str] = None

    if is_excel_filename(filename):
        df, sheet_names, selected_sheet = parse_excel_bytes(raw, sheet_name=sheet_name)
    else:
        df = parse_csv_bytes(raw)

    columns = list(df.columns)
    placeholders_in_design = extract_placeholders(elements)
    columns_set = set(columns)

    unmapped_placeholders = sorted(placeholders_in_design - columns_set)
    unused_columns = sorted(columns_set - placeholders_in_design)
    preview_rows = df.head(5).to_dict(orient="records")

    result = CsvImportResult(
        columns=columns,
        row_count=len(df),
        preview_rows=preview_rows,
        unmapped_placeholders=unmapped_placeholders,
        unused_columns=unused_columns,
        sheet_names=sheet_names,
        selected_sheet=selected_sheet,
    )
    return df, result


def import_csv(raw: bytes, elements: List[CanvasElement]) -> tuple[pd.DataFrame, CsvImportResult]:
    """Backward-compatible wrapper for CSV-only callers/tests."""
    return import_tabular(raw, elements, filename="data.csv")


def rows_to_dicts(df: pd.DataFrame) -> List[Dict[str, Any]]:
    return df.to_dict(orient="records")


def build_sample_workbook_bytes(columns: List[str], fmt: str = "xlsx") -> bytes:
    """
    Build a ready-to-fill Excel (.xlsx) or CSV starter file whose columns
    match the provided placeholder names, complete with one example row.
    """
    cols = columns or ["name", "event", "position", "department", "date"]
    sample_values = {
        "name": "Aarav Sharma",
        "full_name": "Aarav Sharma",
        "event": "AI Workshop 2026",
        "position": "Participant",
        "department": "Computer Science",
        "college": "SSN College of Engineering",
        "date": "15 March 2026",
    }
    row = {c: sample_values.get(c, f"Sample {c}") for c in cols}
    df = pd.DataFrame([row], columns=cols)

    buf = io.BytesIO()
    if fmt == "csv":
        df.to_csv(buf, index=False)
    else:
        with pd.ExcelWriter(buf, engine="openpyxl") as writer:
            df.to_excel(writer, index=False, sheet_name="Participants")
    return buf.getvalue()
