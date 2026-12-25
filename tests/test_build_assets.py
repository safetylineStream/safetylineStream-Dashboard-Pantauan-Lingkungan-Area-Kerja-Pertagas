"""Build aset tidak boleh menimpa data aset yang ada bila berkas sumber tidak lengkap."""
import importlib.util
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parent.parent


def test_berkas_sumber_hilang_tidak_menimpa_data(tmp_path, monkeypatch):
    spec = importlib.util.spec_from_file_location("build_assets", REPO / "scripts" / "build_assets.py")
    ba = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(ba)
    out = tmp_path / "data" / "assets.geojson"
    out.parent.mkdir()
    out.write_text("DATA LAMA", encoding="utf-8")
    monkeypatch.setattr(ba, "RAW", tmp_path / "assets_raw")
    monkeypatch.setattr(ba, "OUT", out)
    with pytest.raises(SystemExit) as e:
        ba.main()
    assert e.value.code != 0 and "tidak diubah" in str(e.value)
    assert out.read_text(encoding="utf-8") == "DATA LAMA"
