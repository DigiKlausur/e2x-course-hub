"""Store the workspace preset a term's setup is based on, and its snapshot.

Existing terms get neither: their setup counts as custom until a preset is picked.

Revision ID: 0008
Revises: 0007
"""

import sqlalchemy as sa
from alembic import op

revision = "0008"
down_revision = "0007"


def upgrade() -> None:
    op.add_column("terms", sa.Column("preset_name", sa.String(), nullable=True))
    op.add_column("terms", sa.Column("preset_snapshot", sa.JSON(), nullable=True))


def downgrade() -> None:
    # Batch mode, because SQLite cannot drop columns in place.
    with op.batch_alter_table("terms") as batch:
        batch.drop_column("preset_snapshot")
        batch.drop_column("preset_name")
