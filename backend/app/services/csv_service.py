"""
CSV import handling (PRD "5. Upload CSV" + "Column names automatically map
to placeholders").

We use pandas for robust CSV parsing (handles quoting, encodings, BOM,
trailing blank rows) as specified in the architecture (pandas for CSV
handling).
"""
from __future__ import annotations

import io
import re
from typing import List, Dict, Any, Set

import pandas as pd
from fastapi import HTTPException

from app.config import MAX_CSV_ROWS
from app.models.schemas import CanvasElement, CsvImportResult, ElementType

PLACEHOLDER_RE = re.compile(r"\{\{\s*([a-zA-Z0-9_]+)\s*\}\}")


def extract_placeholders(elements: List[CanvasElement]) -> Set[str]:
    """Scan every text/image/signature/logo element's content for {{var}} tokens."""
    found: Set[str] = set()
    for el in elements:
        if not el.content:
            continue
        found.update(PLACEHOLDER_RE.findall(el.content))
    return found


def _normalize_column(col: str) -> str:
    """
    Normalize a CSV header into a placeholder-safe key.
    'Full Name' -> 'full_name', 'Event ' -> 'event'
    """
    col = col.strip().lower()
    col = re.sub(r"[^a-z0-9]+", "_", col)
    return col.strip("_")


def parse_csv_bytes(raw: bytes) -> pd.DataFrame:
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

    if df.empty:
        raise HTTPException(status_code=400, detail="CSV has no data rows")

    if len(df) > MAX_CSV_ROWS:
        raise HTTPException(
            status_code=400,
            detail=f"CSV has {len(df)} rows, exceeding the limit of {MAX_CSV_ROWS}",
        )

    # Drop fully-empty rows (common with trailing blank lines in exported CSVs)
    df = df.dropna(how="all")
    # Fill NaN with empty string so downstream .format() never sees 'nan'
    df = df.fillna("")

    # Normalize column headers to placeholder-safe snake_case, keep original
    # as a comment for the caller if ever needed.
    df.columns = [_normalize_column(c) for c in df.columns]
    return df


def import_csv(raw: bytes, elements: List[CanvasElement]) -> tuple[pd.DataFrame, CsvImportResult]:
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
    )
    return df, result


def rows_to_dicts(df: pd.DataFrame) -> List[Dict[str, Any]]:
    return df.to_dict(orient="records")
