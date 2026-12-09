"""Replace the resource tier of a term with one option per resource category.

The stored tiers are dropped, not mapped: existing terms use each category's default
until an option is picked again.

Revision ID: 0007
Revises: 0006
"""

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"


def _term_row_id_column() -> sa.Column:
    return sa.Column(
        "term_row_id",
        sa.String(),
        sa.ForeignKey("terms.id", ondelete="CASCADE"),
        nullable=False,
    )


def _spawn_role_column() -> sa.Column:
    return sa.Column("spawn_role", sa.Enum("STUDENT", "GRADER", name="spawnrole"), nullable=False)


def upgrade() -> None:
    op.drop_table("term_spawn_configs")
    op.create_table(
        "term_resource_selections",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        _term_row_id_column(),
        _spawn_role_column(),
        sa.Column("category", sa.String(), nullable=False),
        sa.Column("option", sa.String(), nullable=False),
        sa.UniqueConstraint("term_row_id", "spawn_role", "category", name="uq_term_role_category"),
    )


def downgrade() -> None:
    # The dropped tiers cannot be restored: terms get no spawn configs, to be chosen again.
    op.drop_table("term_resource_selections")
    op.create_table(
        "term_spawn_configs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        _term_row_id_column(),
        _spawn_role_column(),
        sa.Column("resource", sa.String(), nullable=False),
        sa.UniqueConstraint("term_row_id", "spawn_role", name="uq_term_spawn_role"),
    )
