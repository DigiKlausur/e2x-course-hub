"""Drop the course-level template for new terms.

A new term copies the setup of the course's most recently created term instead.

Revision ID: 0006
Revises: 0005
"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"


def upgrade() -> None:
    op.drop_table("course_spawn_configs")
    # Batch mode, because SQLite cannot drop columns in place.
    with op.batch_alter_table("courses") as batch:
        batch.drop_column("image_family")


def downgrade() -> None:
    # The dropped templates cannot be restored: courses get an empty image family and
    # no spawn configs, to be chosen again.
    op.add_column(
        "courses",
        sa.Column("image_family", sa.String(), nullable=False, server_default=""),
    )
    op.create_table(
        "course_spawn_configs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "course_id",
            sa.String(),
            sa.ForeignKey("courses.course_id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("spawn_role", sa.Enum("STUDENT", "GRADER", name="spawnrole"), nullable=False),
        sa.Column("resource", sa.String(), nullable=False),
        sa.UniqueConstraint("course_id", "spawn_role", name="uq_course_spawn_role"),
    )
