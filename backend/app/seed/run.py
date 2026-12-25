"""Seed sign languages and the starter ASL draft dictionary. Safe to run repeatedly.

    python -m app.seed.run
"""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.animation.spec import validate_animation
from app.db.session import SessionLocal, init_db
from app.models import Sign, SignLanguage
from app.models.sign import VerificationStatus
from app.seed.asl import ASL_FINGERSPELLING, ASL_SIGNS, LICENSE, SOURCE
from app.seed.languages import SIGN_LANGUAGES


def seed(db: Session) -> dict[str, int]:
    created_languages = created_signs = 0
    for data in SIGN_LANGUAGES:
        if not db.scalar(select(SignLanguage).where(SignLanguage.code == data["code"])):
            db.add(SignLanguage(**data))
            created_languages += 1
    db.flush()

    asl = db.scalar(select(SignLanguage).where(SignLanguage.code == "ase"))
    existing = set(db.scalars(select(Sign.gloss).where(Sign.sign_language_id == asl.id)).all())
    for data in [*ASL_SIGNS, *ASL_FINGERSPELLING]:
        if data["gloss"] in existing:
            continue
        db.add(Sign(
            **{**data, "animation": validate_animation(data["animation"])},
            sign_language_id=asl.id,
            verification_status=VerificationStatus.DRAFT,
            source=SOURCE,
            license=LICENSE,
            notes="Seed entry. Needs review by a qualified Deaf ASL signer before verification.",
        ))
        created_signs += 1
    db.commit()
    return {"languages": created_languages, "signs": created_signs}


def main() -> None:
    init_db()
    with SessionLocal() as db:
        result = seed(db)
    print(f"Seeded {result['languages']} sign languages and {result['signs']} signs.")


if __name__ == "__main__":
    main()
