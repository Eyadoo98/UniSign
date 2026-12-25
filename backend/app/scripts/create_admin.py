"""Create or promote an administrator account.

    python -m app.scripts.create_admin admin@example.com
"""

import argparse
import getpass
import sys

from sqlalchemy import func, select

from app.core.security import hash_password
from app.db.session import SessionLocal, init_db
from app.models import User
from app.models.user import Role


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("email")
    parser.add_argument("--name", default="")
    args = parser.parse_args()

    init_db()
    with SessionLocal() as db:
        user = db.scalar(select(User).where(func.lower(User.email) == args.email.lower()))
        if user:
            user.role = Role.ADMIN
            print(f"Promoted existing user {user.email} to admin.")
        else:
            password = getpass.getpass("Password (min 8 chars): ")
            if len(password) < 8:
                sys.exit("Password must be at least 8 characters.")
            user = User(email=args.email.lower(), full_name=args.name,
                        hashed_password=hash_password(password), role=Role.ADMIN)
            db.add(user)
            print(f"Created admin {user.email}.")
        db.commit()


if __name__ == "__main__":
    main()
