from fastapi import APIRouter, Depends, Request, Response

from app.core.allowed_rest import REST_PATH_RE
from app.core.cms_client import CmsClient
from app.core.errors import AppError
from app.core.passthrough import read_gateway_request, relay_response
from app.core.session import Session, get_session
from app.core.uploads import close_upload

router = APIRouter(prefix="/rest")
SessionDep = Depends(get_session)


@router.api_route("/{path:path}", methods=["GET", "POST"])
async def rest(path: str, request: Request, session: Session = SessionDep) -> Response:
    if not REST_PATH_RE.fullmatch(path):
        raise AppError(400, "invalid_path", "Ruta no permitida.")
    if path.split("/", 1)[0] not in request.app.state.allowed_rest_prefixes:
        raise AppError(403, "path_not_allowed", "Ruta no permitida.")
    cms: CmsClient = request.app.state.cms
    kwargs = await read_gateway_request(request)
    try:
        upstream = await cms.send_url(
            request.method, f"{cms.base}/{path}", label=f"rest/{path}", session=session, **kwargs
        )
    finally:
        await close_upload(request)
    return await relay_response(cms, upstream)
