from types import SimpleNamespace

from conftest import CATALOG, CATALOG_WITH_PRESETS, make_term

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


def test_term_environment_hides_a_preset_whose_values_were_changed():
    # Stored before decision 0002: `make_term`'s student tier "small" differs from the
    # snapshot's "medium".
    term = make_term(
        preset_name="data", preset_snapshot=CATALOG_WITH_PRESETS.workspace_presets["data"]
    )

    environment = TermAssembler(NO_PERMISSIONS, CATALOG_WITH_PRESETS).environment(term)

    assert (environment.preset_name, environment.preset) == (None, None)
