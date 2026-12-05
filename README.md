# Undead Outpost room server

This package provides online room creation, joining by code, and a two-player ready check.

## Deploy
- Build command: `npm install`
- Start command: `npm start`

The server listens on `process.env.PORT` and supports Socket.IO/WebSocket connections.

## Socket events
Client -> server:
- `createRoom` (optional acknowledgement callback)
- `joinRoom` with room code (optional acknowledgement callback)
- `setReady` with boolean
- `leaveRoom`

Server -> client:
- `roomState`
- `gameStart` (sent when both players are ready)
- `roomClosed`

## Important
This package implements the room/lobby server only. It does NOT implement real-time PvP movement, aiming, shooting, hit detection, health, or score synchronization. The HTML game client must also be uploaded/served and updated to connect to the deployed server.
