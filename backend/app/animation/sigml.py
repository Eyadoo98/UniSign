"""Partial SiGML (HamNoSys-in-XML) importer.

Only a well-defined subset of HamNoSys symbols is mapped onto the avatar's phonology.
Anything outside that subset is reported back rather than approximated, and every
imported sign enters the dictionary as a draft that still needs expert review.
"""

from dataclasses import dataclass, field
from xml.etree import ElementTree

from app.animation.spec import SignAnimation

HANDSHAPE_TAGS = {
    "hamfist": "S",
    "hamflathand": "B",
    "hamfinger2": "1",
    "hamfinger23": "U",
    "hamfinger23spread": "V",
    "hamfinger2345": "5",
    "hamceeall": "C",
    "hampinchall": "flat_O",
    "hampinch12open": "F",
    "hampinch12": "F",
}

# HamNoSys directions are signer-relative: "o" = away from the signer, "i" = toward,
# "l"/"r" = signer's left/right. For a right-handed signer, left is toward the midline.
_DIR_LETTERS = {"u": "up", "d": "down", "o": "forward", "i": "back", "l": "in", "r": "out"}

LOCATION_TAGS = {
    "hamheadtop": "head_top",
    "hamhead": "forehead",
    "hamforehead": "forehead",
    "hameyes": "eyes",
    "hamnose": "nose",
    "hammouth": "mouth",
    "hamlips": "mouth",
    "hamchin": "chin",
    "hamcheek": "cheek",
    "hamear": "ear",
    "hamneck": "neck",
    "hamshoulders": "shoulder",
    "hamchest": "chest",
    "hamstomach": "stomach",
    "hambelowstomach": "waist",
    "hamneutralspace": "neutral",
}

_MOVE_DISTANCE = 0.12
_IGNORED = {"hamnondominant", "hamtouch", "hamclose"}


@dataclass
class SigmlSign:
    gloss: str
    animation: dict | None
    unmapped: list[str] = field(default_factory=list)
    error: str | None = None


def _directions(tag: str, prefix: str) -> str | None:
    suffix = tag.removeprefix(prefix)
    if not suffix or any(ch not in _DIR_LETTERS for ch in suffix):
        return None
    return "+".join(_DIR_LETTERS[ch] for ch in suffix)


def _offset_for(direction: str) -> tuple[float, float, float]:
    lateral = up = forward = 0.0
    for part in direction.split("+"):
        match part:
            case "up":
                up += _MOVE_DISTANCE
            case "down":
                up -= _MOVE_DISTANCE
            case "forward":
                forward += _MOVE_DISTANCE
            case "back":
                forward -= _MOVE_DISTANCE
            case "in":
                lateral -= _MOVE_DISTANCE
            case "out":
                lateral += _MOVE_DISTANCE
    return (lateral, up, forward)


def _parse_manual(manual: ElementTree.Element) -> tuple[dict, list[str]]:
    handshape = location = fingers = palm = None
    moves: list[str] = []
    repeat = 1
    unmapped: list[str] = []

    for el in manual.iter():
        tag = el.tag
        if tag == "hamnosys_manual":
            continue
        if tag in HANDSHAPE_TAGS and handshape is None:
            handshape = HANDSHAPE_TAGS[tag]
        elif tag in LOCATION_TAGS and location is None:
            location = LOCATION_TAGS[tag]
        elif tag.startswith("hamextfinger") and (d := _directions(tag, "hamextfinger")):
            fingers = d
        elif tag.startswith("hampalm") and (d := _directions(tag, "hampalm")):
            palm = d
        elif tag.startswith("hammove") and (d := _directions(tag, "hammove")):
            moves.append(d)
        elif tag == "hamrepeatfromstart":
            repeat = 2
        elif tag not in _IGNORED:
            unmapped.append(tag)

    missing = [
        name
        for name, value in (("handshape", handshape), ("finger direction", fingers), ("palm", palm))
        if value is None
    ]
    if missing:
        raise ValueError(f"missing or unsupported {', '.join(missing)}")

    location = location or "neutral"
    start = {"t": 0.0, "handshape": handshape, "location": location, "palm": palm, "fingers": fingers}
    keyframes = [start]
    lateral = up = forward = 0.0
    for i, move in enumerate(moves, start=1):
        dl, du, df = _offset_for(move)
        lateral, up, forward = lateral + dl, up + du, forward + df
        keyframes.append({**start, "t": i / len(moves), "offset": (lateral, up, forward)})
    if len(keyframes) == 1:
        keyframes.append({**start, "t": 1.0})

    animation = {"duration_ms": 900, "repeat": repeat, "dominant": {"keyframes": keyframes}}
    return SignAnimation.model_validate(animation).model_dump(mode="json"), unmapped


def parse_sigml(xml_text: str) -> list[SigmlSign]:
    try:
        root = ElementTree.fromstring(xml_text)
    except ElementTree.ParseError as exc:
        raise ValueError(f"invalid XML: {exc}") from exc

    results: list[SigmlSign] = []
    for sign_el in root.iter("hns_sign"):
        gloss = (sign_el.get("gloss") or "").strip().upper()
        if not gloss:
            results.append(SigmlSign(gloss="", animation=None, error="sign has no gloss attribute"))
            continue
        manual = sign_el.find("hamnosys_manual")
        if manual is None:
            results.append(SigmlSign(gloss=gloss, animation=None, error="no hamnosys_manual element"))
            continue
        try:
            animation, unmapped = _parse_manual(manual)
            results.append(SigmlSign(gloss=gloss, animation=animation, unmapped=unmapped))
        except ValueError as exc:
            results.append(SigmlSign(gloss=gloss, animation=None, error=str(exc)))
    return results
