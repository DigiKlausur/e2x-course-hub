from types import SimpleNamespace

from conftest import CATALOG, make_term

from e2x_course_hub.course_service.terms.assembler import TermAssembler
from e2x_course_hub.schema.catalog import UnavailableSelection

# Only `unavailable` is under test, so the user may do nothing.
NO_PERMISSIONS = SimpleNamespace(has_permission=lambda *args, **kwargs: False)

TERM_ASSEMBLER = TermAssembler(NO_PERMISSIONS, CATALOG)

# `make_term` uses the tag "latest", which the catalog does not have.
MISSING_TAG = [UnavailableSelection(kind="image_tag", name="latest")]


def test_term_summary_lists_a_tag_missing_from_the_catalog():
    summary = TERM_ASSEMBLER.summary("c1", "t1", make_term())

    assert summary.unavailable == MISSING_TAG


def test_term_environment_lists_a_tag_missing_from_the_catalog():
    environment = TERM_ASSEMBLER.environment(make_term())

    assert environment.unavailable == MISSING_TAG
