"""Phonological vocabulary shared with the frontend avatar.

Keep these lists in sync with `frontend/src/avatar/phonology.ts`; the frontend holds the
numeric joint values for each code, the backend only validates that a code exists.
"""

HANDSHAPES: frozenset[str] = frozenset(
    {
        "A", "B", "C", "D", "E", "F", "G", "H", "I", "K", "L", "M", "N", "O",
        "R", "S", "T", "U", "V", "W", "X", "Y",
        "1", "3", "5",
        "open_A", "open_B", "bent_B", "flat_O", "claw_5", "bent_V", "bent_1", "closed_3", "ILY",
        "relaxed",
    }
)

LOCATIONS: frozenset[str] = frozenset(
    {
        "rest", "neutral", "neutral_high", "neutral_low", "center", "forward", "fingerspell",
        "head_top", "forehead", "temple", "eyes", "nose", "mouth", "chin", "cheek", "ear", "neck",
        "shoulder", "shoulder_opposite", "chest", "chest_dominant", "stomach", "side", "waist",
        # Relative to the non-dominant hand (resolved per frame by the avatar).
        "nd_palm", "nd_back", "nd_fingers", "nd_wrist",
    }
)

# Body-relative directions. "in" points toward the body midline from the hand's side,
# "out" away from it, so the same spec mirrors correctly for the non-dominant hand.
DIRECTIONS: frozenset[str] = frozenset({"up", "down", "forward", "back", "in", "out"})

FACIAL_EXPRESSIONS: frozenset[str] = frozenset(
    {
        "neutral", "raised_brows", "furrowed_brows", "smile", "frown", "puffed_cheeks",
        "pursed_lips", "mouth_open", "squint",
    }
)

HEAD_MOVEMENTS: frozenset[str] = frozenset(
    {"none", "nod", "shake", "tilt_forward", "tilt_back", "tilt_side"}
)


def is_valid_direction(expr: str) -> bool:
    parts = [p.strip() for p in expr.split("+") if p.strip()]
    return bool(parts) and all(p in DIRECTIONS for p in parts)
