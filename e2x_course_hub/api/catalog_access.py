"""Reading the infrastructure catalog without letting a broken provider break the service.

A provider can be missing (not installed or misconfigured) or fail on a call (e.g. an
invalid catalog file after a live edit). Either way, the parts that need the catalog
answer with CatalogUnavailableError, and the rest of the service keeps working.
"""

from logging import Logger

from ..contract.providers import InfrastructureCatalogProvider
from ..errors import CatalogUnavailableError
from ..schema.catalog import InfrastructureCatalogOptions


class MissingCatalogProvider:
    """Stands in for a provider that could not be loaded; every call fails."""

    def __init__(self, reason: str):
        self.reason = reason

    def get_infrastructure_catalog(self) -> InfrastructureCatalogOptions:
        raise RuntimeError(self.reason)


class GuardedCatalogProvider:
    """Wraps a provider: its errors are logged and raised as CatalogUnavailableError."""

    def __init__(self, provider: InfrastructureCatalogProvider, logger: Logger):
        self._provider = provider
        self._logger = logger

    def get_infrastructure_catalog(self) -> InfrastructureCatalogOptions:
        try:
            return self._provider.get_infrastructure_catalog()
        except Exception as error:
            self._logger.error("Cannot read the infrastructure catalog: %s", error, exc_info=True)
            raise CatalogUnavailableError() from error
