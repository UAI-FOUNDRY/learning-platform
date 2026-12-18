"""Instructor access requests (Admin-Approved Instructor Access)

Adds ONE new table, `instructor_access_requests`. No existing table, column or row is
changed; `users` is only referenced by two nullable foreign keys (ON DELETE SET NULL).

- one pending request per email (partial unique index on lower(email))
- rejected/approved requests are kept, so an applicant can reapply
- password_hash only; plaintext passwords are never stored
- Row Level Security enabled with no policies, same as every other table (see 0004):
  Supabase's public API roles cannot read it; the backend (table owner) can.

Downgrade drops only this table.

Revision ID: 0006
Revises: 0005
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0006"
down_revision: Union[str, Sequence[str], None] = "0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "instructor_access_requests"
SUPABASE_API_ROLES = ("anon", "authenticated")


def upgrade() -> None:
    op.create_table(
        TABLE,
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("full_name", sa.String(length=255), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("qualification", sa.String(length=200), nullable=False),
        sa.Column("teaching_experience", sa.Text(), nullable=False),
        sa.Column("portfolio_url", sa.String(length=2048), nullable=True),
        sa.Column("status", sa.String(length=16), server_default="pending", nullable=False),
        sa.Column("requested_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("reviewed_by_id", sa.String(length=64), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("rejection_reason", sa.Text(), nullable=True),
        sa.Column("can_reapply", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("approved_user_id", sa.String(length=64), nullable=True),
        sa.Column("request_ip", sa.String(length=45), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.ForeignKeyConstraint(["reviewed_by_id"], ["users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["approved_user_id"], ["users.id"], ondelete="SET NULL"),
        sa.CheckConstraint("status IN ('pending', 'approved', 'rejected')",
                           name="ck_instructor_access_requests_status"),
        sa.CheckConstraint(
            "status <> 'rejected' OR (rejection_reason IS NOT NULL AND length(trim(rejection_reason)) > 0)",
            name="ck_instructor_access_requests_rejection_reason",
        ),
        sa.CheckConstraint("status = 'pending' OR reviewed_at IS NOT NULL",
                           name="ck_instructor_access_requests_reviewed_at"),
    )
    op.create_index(
        "uq_instructor_access_requests_pending_email", TABLE, [sa.text("lower(email)")], unique=True,
        postgresql_where=sa.text("status = 'pending'"), sqlite_where=sa.text("status = 'pending'"),
    )
    op.create_index("ix_instructor_access_requests_email_lower", TABLE, [sa.text("lower(email)")])
    op.create_index("ix_instructor_access_requests_status_requested_at", TABLE, ["status", "requested_at"])
    op.create_index("ix_instructor_access_requests_request_ip_requested_at", TABLE, ["request_ip", "requested_at"])
    op.create_index(op.f("ix_instructor_access_requests_reviewed_by_id"), TABLE, ["reviewed_by_id"])
    op.create_index(op.f("ix_instructor_access_requests_approved_user_id"), TABLE, ["approved_user_id"])

    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(f'ALTER TABLE public."{TABLE}" ENABLE ROW LEVEL SECURITY')
        roles = [r[0] for r in bind.execute(sa.text(
            "SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated')"))]
        if roles:
            op.execute(f'REVOKE ALL ON TABLE public."{TABLE}" FROM {", ".join(roles)}')


def downgrade() -> None:
    op.drop_index(op.f("ix_instructor_access_requests_approved_user_id"), table_name=TABLE)
    op.drop_index(op.f("ix_instructor_access_requests_reviewed_by_id"), table_name=TABLE)
    op.drop_index("ix_instructor_access_requests_request_ip_requested_at", table_name=TABLE)
    op.drop_index("ix_instructor_access_requests_status_requested_at", table_name=TABLE)
    op.drop_index("ix_instructor_access_requests_email_lower", table_name=TABLE)
    op.drop_index("uq_instructor_access_requests_pending_email", table_name=TABLE)
    op.drop_table(TABLE)
