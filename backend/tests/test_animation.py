import pytest
from pydantic import ValidationError

from app.animation.sigml import parse_sigml
from app.animation.spec import SignAnimation
from app.seed.asl import ASL_FINGERSPELLING, ASL_SIGNS


def test_all_seed_animations_validate():
    for entry in [*ASL_SIGNS, *ASL_FINGERSPELLING]:
        SignAnimation.model_validate(entry["animation"])


def test_rejects_unknown_handshape():
    with pytest.raises(ValidationError):
        SignAnimation.model_validate({"dominant": {"keyframes": [
            {"t": 0, "handshape": "ZZ", "location": "chin", "palm": "back", "fingers": "up"}]}})


def test_relative_location_requires_non_dominant_track():
    with pytest.raises(ValidationError):
        SignAnimation.model_validate({"dominant": {"keyframes": [
            {"t": 0, "handshape": "A", "location": "nd_palm", "palm": "in", "fingers": "forward"}]}})


def test_sigml_subset_import():
    xml = """<sigml>
      <hns_sign gloss="test">
        <hamnosys_manual>
          <hamflathand/><hamextfingeru/><hampalmo/><hamforehead/><hammoveo/><hamarcu/>
        </hamnosys_manual>
      </hns_sign>
      <hns_sign gloss="broken"><hamnosys_manual><hamforehead/></hamnosys_manual></hns_sign>
    </sigml>"""
    ok, broken = parse_sigml(xml)
    assert ok.gloss == "TEST" and ok.error is None
    kfs = ok.animation["dominant"]["keyframes"]
    assert kfs[0]["handshape"] == "B" and kfs[0]["palm"] == "forward"
    assert kfs[-1]["offset"][2] > 0
    assert ok.unmapped == ["hamarcu"]
    assert broken.error and "handshape" in broken.error
