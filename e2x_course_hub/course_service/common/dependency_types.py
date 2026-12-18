from typing import Annotated

from e2x_hub_rbac.auth import PermissionChecker
from fastapi import Depends
from jupyterhub_fastapi_adapter.dependencies import User, require_authenticated_user
from sqlalchemy.orm import Session

from ...api.course_api import CourseAPI
from ...api.infrastructure_api import InfrastructureAPI
from ...api.membership_api import MembershipAPI
from ...schema.catalog import InfrastructureCatalogOptions
from ...settings import UsernameSettings
from .dependencies import (
    get_catalog,
    get_course_api,
    get_db_session,
    get_infrastructure_api,
    get_membership_api,
    get_permission_checker,
    get_username_settings,
)

CurrentUser = Annotated[User, Depends(require_authenticated_user)]
DBSession = Annotated[Session, Depends(get_db_session)]
CourseAPIDep = Annotated[CourseAPI, Depends(get_course_api)]
MembershipAPIDep = Annotated[MembershipAPI, Depends(get_membership_api)]
InfrastructureAPIDep = Annotated[InfrastructureAPI, Depends(get_infrastructure_api)]
PermissionCheckerDep = Annotated[PermissionChecker, Depends(get_permission_checker)]
CatalogDep = Annotated[InfrastructureCatalogOptions | None, Depends(get_catalog)]
UsernameSettingsDep = Annotated[UsernameSettings, Depends(get_username_settings)]
