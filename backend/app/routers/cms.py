from fastapi import APIRouter, Depends, Request, Response

from app.config import ACTION_RE
from app.core.cms_client import CmsClient
from app.core.errors import AppError
from app.core.passthrough import read_gateway_request, relay_response
from app.core.session import Session, get_session
from app.core.uploads import close_upload

router = APIRouter(prefix="/cms")
SessionDep = Depends(get_session)


@router.api_route("/{action}", methods=["GET", "POST"])
async def gateway(
    action: str, request: Request, session: Session = SessionDep
) -> Response:
    if not ACTION_RE.fullmatch(action):
        raise AppError(400, "invalid_action", "Acción no permitida.")
    if action not in request.app.state.allowed_actions:
        raise AppError(403, "action_not_allowed", "Acción no permitida.")
    cms: CmsClient = request.app.state.cms
    kwargs = await read_gateway_request(request)
    try:
        upstream = await cms.send(request.method, action, session=session, **kwargs)
    finally:
        await close_upload(request)
    return await relay_response(cms, upstream)
