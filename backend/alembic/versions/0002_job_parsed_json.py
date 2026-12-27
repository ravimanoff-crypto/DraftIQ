"""Add parsed_json JSONB column to job_descriptions for reviewed NLP extraction.

Revision ID: 0002_job_parsed_json
Revises: 0001_initial_schema
Create Date: 2026-12-27
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0002_job_parsed_json"
down_revision: Union[str, None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "job_descriptions",
        sa.Column("parsed_json", postgresql.JSONB(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("job_descriptions", "parsed_json")
