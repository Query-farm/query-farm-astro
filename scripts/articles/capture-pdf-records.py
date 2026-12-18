"""Rebuild the article's evidence from the published demo with DuckDB 2.0.1, uv and Poppler.

Run python3 scripts/articles/capture-pdf-records.py, then node scripts/generate-pdf-records-og-image.mjs.
"""
import hashlib
import io
import re
import shutil
import subprocess
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SLUG = "duckdb-pdf-records"
MEDIA = ROOT / "public/media/posts" / SLUG
COMPONENT = ROOT / "src/components/blog/pdf"
SHA256 = "46bac2aaa781fc7da8117d93b28a838734b7e1a5e5fa74c0e7272d641b132673"


def capture(folder):
    article = (ROOT / f"src/content/blog/{SLUG}.mdx").read_text()
    url = re.search(r"https://github.com/Query-farm/vgi-pdf-catalog/releases/download/v[\d.]+/records.zip", article)[0]
    with urllib.request.urlopen(url, timeout=60) as stream:
        data = stream.read(4_000_000)
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError("Unexpected records.zip checksum")
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for name in archive.namelist():
            if name == "invoices.pdf" or name.endswith(".whl"):
                (folder / Path(name).name).write_bytes(archive.read(name))

    # Run all the reader's queries first. The viewer saves only portable fields.
    queries = re.findall(r"```sql\n(.*?)\n```", article, re.S)
    sql = "\n".join(queries) + """
    SELECT CASE WHEN sum(invoice_total) = 68.50 AND count(*) = 3
                THEN true ELSE error('The invoice batch changed') END
    FROM checked_invoices;
    COPY (
      SELECT l._page AS page, i.invoice_number, l.description, l.quantity,
             printf('%.2f', l.unit_price) AS unit_price
      FROM bills.records.line_item AS l
      JOIN bills.records.invoice AS i ON i._record_id = l._parent_id
      ORDER BY l._page, i.invoice_number, l.description
    ) TO 'items.json' (FORMAT JSON, ARRAY);
    COPY (
      SELECT i.invoice_number, f.page, f.value, f.x0, f.top, f.x1, f.bottom
      FROM bills.records.invoice AS i JOIN bills.record_fields AS f USING (_record_id)
      WHERE f.field_name = 'invoice_total' ORDER BY i.invoice_number
    ) TO 'totals.json' (FORMAT JSON, ARRAY);
    """
    subprocess.run(["duckdb", "-bail", ":memory:"], input=sql, text=True, cwd=folder, check=True)
    subprocess.run(["pdftoppm", "-r", "144", "-png", "invoices.pdf", "page"], cwd=folder, check=True)
    MEDIA.mkdir(parents=True, exist_ok=True)
    for name in ("invoices.pdf", "page-1.png", "page-2.png", "page-3.png"):
        shutil.copyfile(folder / name, MEDIA / name)
    for name in ("items.json", "totals.json"):
        shutil.copyfile(folder / name, COMPONENT / name)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as temp:
        capture(Path(temp))
