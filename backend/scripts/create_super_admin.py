"""
Create the platform's initial Super Admin account securely.

Public registration can never create a super_admin, so administrators must be
provisioned with this backend setup script. Run it from the backend/ folder:

    # Interactive prompt for email and password:
    python -m scripts.create_super_admin

    # Or with CLI options:
    python -m scripts.create_super_admin --email admin@example.com --name "Platform Admin"

The password is asked for interactively via secure masked prompt (or read from
SUPER_ADMIN_PASSWORD environment variable for automated setup/CI).

Safety guarantees:
1. Validates email format and password strength according to backend rules.
2. Hashes passwords using bcrypt with a secure random salt (app.utils.security).
3. Assigns role 'super_admin' explicitly with 'active' status.
4. Checks whether a Super Admin with this email already exists; if so, reports that
   fact safely and makes no modifications (idempotent, safe to run multiple times).
5. If the email belongs to a non-admin account (e.g., learner or instructor), refuses
   to modify it to prevent accidental privilege escalation or silent credential alteration.
6. Never prints passwords, password hashes, or tokens.
"""
import argparse
import getpass
import os
import sys

from app.database.session import SessionLocal
from app.models.user import User
from app.utils.security import get_password_hash
from app.utils.validators import is_valid_email

MIN_PASSWORD_LENGTH = 8


def _read_password() -> str:
    env_password = os.environ.get("SUPER_ADMIN_PASSWORD")
    if env_password:
        return env_password
    first = getpass.getpass("Enter Super Admin password: ")
    if len(first) < MIN_PASSWORD_LENGTH:
        sys.exit(f"Error: Password must be at least {MIN_PASSWORD_LENGTH} characters long.")
    second = getpass.getpass("Confirm Super Admin password: ")
    if first != second:
        sys.exit("Error: Passwords do not match.")
    return first


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Securely create the initial Super Admin account.")
    parser.add_argument("--email", default=None, help="Super Admin institutional email address")
    parser.add_argument("--name", default=None, help="Administrator's full name (default: Super Admin)")
    args = parser.parse_args(argv)

    # 1. Interactive prompt if email is not provided on CLI
    email = args.email
    if not email:
        try:
            email = input("Enter Super Admin email: ").strip()
        except (KeyboardInterrupt, EOFError):
            print("\nSetup cancelled.")
            return 1

    email = email.lower().strip()
    if not is_valid_email(email):
        sys.exit(f"Error: Invalid email address format: '{email}'")

    # Name handling
    name = args.name
    if not name:
        if args.email:
            name = "Super Admin"
        else:
            try:
                name = input("Enter Full Name [Super Admin]: ").strip() or "Super Admin"
            except (KeyboardInterrupt, EOFError):
                name = "Super Admin"
    name = name.strip() or "Super Admin"

    if SessionLocal is None:
        sys.exit("Error: DATABASE_URL is not configured. Set it in backend/.env first.")

    db = SessionLocal()
    try:
        # 2. Check whether account already exists
        user = db.query(User).filter(User.email == email).first()

        if user is not None:
            if user.role == "super_admin":
                print(f"[INFO] Super Admin account '{email}' already exists (ID: {user.id}, Status: {user.status}).")
                print("[INFO] No modifications made. The existing Super Admin account is intact.")
                return 0
            else:
                sys.exit(
                    f"Error: An account with email '{email}' already exists with role '{user.role}'. "
                    f"To prevent accidental privilege escalation, existing accounts cannot be modified through this setup script."
                )

        # 3. Read & validate password securely (interactive masked prompt or env var)
        password = _read_password()
        if len(password) < MIN_PASSWORD_LENGTH:
            sys.exit(f"Error: Password must be at least {MIN_PASSWORD_LENGTH} characters long.")

        # 4. Hash password with bcrypt and create Super Admin user
        new_admin = User(
            email=email,
            full_name=name,
            hashed_password=get_password_hash(password),
            role="super_admin",
            status="active",
            is_email_verified=True,
        )
        db.add(new_admin)
        db.commit()
        db.refresh(new_admin)

        print(f"[SUCCESS] Initial Super Admin account created successfully!")
        print(f"          Email:  {new_admin.email}")
        print(f"          Name:   {new_admin.full_name}")
        print(f"          Role:   {new_admin.role}")
        print(f"          ID:     {new_admin.id}")
        print(f"          Status: {new_admin.status}")
        print("\nYou can now sign in at http://localhost:5173/login to access the Super Admin Dashboard.")
        return 0
    except Exception as exc:
        db.rollback()
        sys.exit(f"Database error during Super Admin provisioning: {exc}")
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
