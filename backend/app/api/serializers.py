from app.models import Sign, TranslationRecord
from app.schemas import SignOut, TranslationRecordOut


def sign_out(sign: Sign) -> SignOut:
    return SignOut.model_validate(
        {
            **{c.name: getattr(sign, c.name) for c in Sign.__table__.columns},
            "sign_language_code": sign.language.code,
            "asset_url": sign.animation_asset.url if sign.animation_asset else None,
        }
    )


def record_out(record: TranslationRecord) -> TranslationRecordOut:
    return TranslationRecordOut.model_validate(
        {
            **{c.name: getattr(record, c.name) for c in TranslationRecord.__table__.columns},
            "sign_language_code": record.sign_language.code,
        }
    )
