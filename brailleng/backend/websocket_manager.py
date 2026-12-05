"""Authenticated WebSocket connection manager for browsers and ESP32 hardware."""

import asyncio
from typing import Dict, Iterable, Set
from fastapi import WebSocket


class WebSocketManager:
    def __init__(self) -> None:
        self._user_sockets: Dict[int, Set[WebSocket]] = {}
        self._device_sockets: Dict[str, WebSocket] = {}
        self._lock = asyncio.Lock()

    async def connect_user(self, user_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            self._user_sockets.setdefault(user_id, set()).add(websocket)

    async def disconnect_user(self, user_id: int, websocket: WebSocket) -> None:
        async with self._lock:
            sockets = self._user_sockets.get(user_id)
            if sockets and websocket in sockets:
                sockets.remove(websocket)
            if sockets is not None and len(sockets) == 0:
                self._user_sockets.pop(user_id, None)

    async def connect_device(self, device_id: str, websocket: WebSocket) -> None:
        await websocket.accept()
        async with self._lock:
            old = self._device_sockets.get(device_id)
            if old and old is not websocket:
                try:
                    await old.close(code=1000)
                except Exception:
                    pass
            self._device_sockets[device_id] = websocket

    async def disconnect_device(self, device_id: str, websocket: WebSocket) -> None:
        async with self._lock:
            current = self._device_sockets.get(device_id)
            if current is websocket:
                self._device_sockets.pop(device_id, None)

    def is_user_online(self, user_id: int) -> bool:
        return bool(self._user_sockets.get(user_id))

    def is_device_online(self, device_id: str) -> bool:
        return device_id in self._device_sockets

    async def send_to_users(self, user_ids: Iterable[int], payload: dict) -> None:
        targets: list[tuple[int, WebSocket]] = []
        async with self._lock:
            for uid in set(user_ids):
                for ws in self._user_sockets.get(uid, set()):
                    targets.append((uid, ws))

        for uid, ws in targets:
            try:
                await ws.send_json(payload)
            except Exception:
                await self.disconnect_user(uid, ws)

    async def broadcast_all_users(self, payload: dict) -> None:
        async with self._lock:
            all_ids = list(self._user_sockets.keys())
        await self.send_to_users(all_ids, payload)

    async def send_to_device(self, device_id: str, payload: dict) -> bool:
        async with self._lock:
            ws = self._device_sockets.get(device_id)
        if not ws:
            return False
        try:
            await ws.send_json(payload)
            return True
        except Exception:
            await self.disconnect_device(device_id, ws)
            return False


ws_manager = WebSocketManager()
