import asyncio
import json
import logging
from typing import Any, AsyncGenerator

logger = logging.getLogger(__name__)


class RealtimeManager:
    def __init__(self):
        # Maps channel name -> set of asyncio.Queue
        self._channels: dict[str, set[asyncio.Queue]] = {}
        self._lock = asyncio.Lock()

    async def subscribe(self, channel: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue(maxsize=100)
        async with self._lock:
            if channel not in self._channels:
                self._channels[channel] = set()
            self._channels[channel].add(q)
        return q

    async def unsubscribe(self, channel: str, q: asyncio.Queue) -> None:
        async with self._lock:
            if channel in self._channels:
                self._channels[channel].discard(q)
                if not self._channels[channel]:
                    del self._channels[channel]

    async def broadcast(self, channel: str, event_type: str, payload: dict[str, Any]) -> None:
        message = json.dumps({"type": event_type, "data": payload, "channel": channel})
        async with self._lock:
            queues = list(self._channels.get(channel, []))

        for q in queues:
            try:
                q.put_nowait(message)
            except asyncio.QueueFull:
                logger.warning(f"Subscriber queue full for channel {channel}, dropping message")
            except Exception as e:
                logger.warning(f"Broadcast error on channel {channel}: {e}")

    async def event_generator(self, channel: str) -> AsyncGenerator[str, None]:
        q = await self.subscribe(channel)
        try:
            # Yield initial connection heartbeat
            yield f"event: connected\ndata: {json.dumps({'status': 'connected', 'channel': channel})}\n\n"
            while True:
                try:
                    # Timeout heartbeat every 20 seconds so connection stays open
                    msg = await asyncio.wait_for(q.get(), timeout=20.0)
                    yield f"event: message\ndata: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": ping\n\n"
        finally:
            await self.unsubscribe(channel, q)


realtime_manager = RealtimeManager()
