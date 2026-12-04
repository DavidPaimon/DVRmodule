from fastapi import APIRouter, Depends, Request, Response

from app.config import ACTION_RE
from app.core.cms_client import CmsClient
from app.core.errors import AppError
from app.core.passthrough import read_client_request, relay_response
from app.core.session import Session, get_session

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
    params, data, json_body = await read_client_request(request)
    upstream = await cms.send(
        request.method, action, session=session, params=params, data=data, json_body=json_body
    )
    return await relay_response(cms, upstream)
