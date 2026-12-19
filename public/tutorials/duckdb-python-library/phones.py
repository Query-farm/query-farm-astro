# /// script
# requires-python = ">=3.14,<3.15"
# dependencies = ["vgi-python==0.55.2", "phonenumbers==9.0.45", "pyarrow==26.0.1"]
# ///
"""Expose a phone matching key to DuckDB. Run with uv from the VGI attachment."""

from typing import Annotated

import phonenumbers as phone
import pyarrow as pa
from vgi import Param, Returns, ScalarFunction, Worker
from vgi.catalog import Catalog, Schema


def match_key(raw: str | None, region: str | None) -> str | None:
    if not raw:
        return None
    try:
        number = phone.parse(raw, region)
    except phone.NumberParseException:
        return None
    # Formatting as E.164 would silently discard the extension.
    if number.extension or not phone.is_valid_number(number):
        return None
    return phone.format_number(number, phone.PhoneNumberFormat.E164)


class E164(ScalarFunction):
    """Normalize a valid unextended number, using a country code for local input."""

    @classmethod
    def compute(
        cls,
        raw: Annotated[pa.StringArray, Param()],
        region: Annotated[pa.StringArray, Param()],
    ) -> Annotated[pa.StringArray, Returns()]:
        return pa.array(
            [match_key(r.as_py(), c.as_py()) for r, c in zip(raw, region, strict=True)],
            type=pa.string(),
        )


class Phones(Worker):
    catalog = Catalog(name="phones", schemas=[Schema(path=["main"], functions=[E164])])


if __name__ == "__main__":
    Phones().run()
