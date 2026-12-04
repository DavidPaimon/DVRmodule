from fastapi import APIRouter, Depends, Request, Response

from app.core.allowed_rest import REST_PATH_RE
from app.core.cms_client import CmsClient
from app.core.errors import AppError
from app.core.passthrough import read_client_request, relay_response
from app.core.session import Session, get_session

router = APIRouter(prefix="/rest")
SessionDep = Depends(get_session)


@router.api_route("/{path:path}", methods=["GET", "POST"])
async def rest(path: str, request: Request, session: Session = SessionDep) -> Response:
    if not REST_PATH_RE.fullmatch(path):
        raise AppError(400, "invalid_path", "Ruta no permitida.")
    if path.split("/", 1)[0] not in request.app.state.allowed_rest_prefixes:
        raise AppError(403, "path_not_allowed", "Ruta no permitida.")
    cms: CmsClient = request.app.state.cms
    params, data, json_body = await read_client_request(request)
    upstream = await cms.send_url(
        request.method, f"{cms.base}/{path}", label=f"rest/{path}",
        session=session, params=params, data=data, json_body=json_body,
    )
    return await relay_response(cms, upstream)
