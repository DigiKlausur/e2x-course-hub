"""Drop the profile from course and term spawn configs.

Profiles are no longer part of the contract: the infrastructure provider decides them per
spawn role, without the hub knowing about them.

Revision ID: 0005
Revises: 0004
"""

import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"

_TABLES = ("course_spawn_configs", "term_spawn_configs")


def upgrade() -> None:
    for table in _TABLES:
        # Batch mode, because SQLite cannot drop columns in place.
        with op.batch_alter_table(table) as batch:
            batch.drop_column("profile")


def downgrade() -> None:
    # The dropped profiles cannot be restored, so configs get an empty profile.
    for table in _TABLES:
        op.add_column(
            table,
            sa.Column("profile", sa.String(), nullable=False, server_default=""),
        )
