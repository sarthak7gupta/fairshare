from typing import Annotated
from fastapi import APIRouter, Depends, Query, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from app.api.deps import get_current_user_optional
from app.core.realtime import realtime_manager
from app.models import User

router = APIRouter(prefix="/realtime", tags=["realtime"])


class BroadcastRequest(BaseModel):
    channel: str
    event_type: str
    payload: dict


@router.get("/events")
async def sse_events(
    channel: str = Query(..., description="Channel name, e.g. group:123 or user:456"),
    current_user: Annotated[User | None, Depends(get_current_user_optional)] = None,
):
    # Channel access control can be validated here
    return StreamingResponse(
        realtime_manager.event_generator(channel),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.post("/broadcast")
async def trigger_broadcast(
    req: BroadcastRequest,
    current_user: Annotated[User | None, Depends(get_current_user_optional)] = None,
):
    await realtime_manager.broadcast(req.channel, req.event_type, req.payload)
    return {"status": "broadcasted", "channel": req.channel, "event_type": req.event_type}
