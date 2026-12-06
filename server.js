
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: "*" }
});

app.use(express.static("public"));

const rooms = new Map();

function makeCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;

  do {
    code = Array.from(
      { length: 5 },
      () => chars[Math.floor(Math.random() * chars.length)]
    ).join("");
  } while (rooms.has(code));

  return code;
}

function publicState(room) {
  return {
    code: room.code,
    players: [...room.players.values()].map(p => ({
      id: p.id,
      ready: p.ready,
      position: p.position
    }))
  };
}

function emitRoom(room) {
  io.to(room.code).emit("roomState", publicState(room));

  if (
    room.players.size === 2 &&
    [...room.players.values()].every(p => p.ready)
  ) {
    io.to(room.code).emit("gameStart", { code: room.code });
  }
}

function leaveRoom(socket) {
  const code = socket.data.roomCode;
  if (!code) return;

  const room = rooms.get(code);

  socket.leave(code);
  socket.data.roomCode = null;

  if (!room) return;

  room.players.delete(socket.id);

  if (room.players.size === 0) {
    rooms.delete(code);
  } else {
    io.to(code).emit("roomClosed", {
      reason: "Игрок покинул комнату"
    });

    emitRoom(room);
  }
}

io.on("connection", socket => {

  socket.on("createRoom", ack => {
    leaveRoom(socket);

    const code = makeCode();

    const room = {
      code,
      players: new Map()
    };

    room.players.set(socket.id, {
      id: socket.id,
      ready: false,
      position: null
    });

    rooms.set(code, room);

    socket.join(code);
    socket.data.roomCode = code;

    if (typeof ack === "function") {
      ack({ ok: true, code });
    }

    emitRoom(room);
  });

  socket.on("joinRoom", (rawCode, ack) => {
    leaveRoom(socket);

    const code = String(rawCode || "").trim().toUpperCase();
    const room = rooms.get(code);

    if (!room) {
      if (typeof ack === "function") {
        ack({ ok: false, error: "Комната не найдена" });
      }
      return;
    }

    if (room.players.size >= 2) {
      if (typeof ack === "function") {
        ack({ ok: false, error: "Комната уже заполнена" });
      }
      return;
    }

    room.players.set(socket.id, {
      id: socket.id,
      ready: false,
      position: null
    });

    socket.join(code);
    socket.data.roomCode = code;

    if (typeof ack === "function") {
      ack({ ok: true, code });
    }

    emitRoom(room);
  });

  socket.on("setReady", ready => {
    const room = rooms.get(socket.data.roomCode);

    if (!room || !room.players.has(socket.id)) return;

    room.players.get(socket.id).ready = Boolean(ready);

    emitRoom(room);
  });

  // Принимаем координаты и поворот игрока
  socket.on("playerMove", data => {
    const room = rooms.get(socket.data.roomCode);

    if (!room || !room.players.has(socket.id) || !data) return;

    const x = Number(data.x);
    const z = Number(data.z);
    const rotation = Number(data.rotation);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      !Number.isFinite(rotation)
    ) {
      return;
    }

    const position = { x, z, rotation };

    room.players.get(socket.id).position = position;

    // Передаём движение второму игроку
    socket.to(room.code).emit("playerMoved", {
      id: socket.id,
      position
    });
  });

  socket.on("leaveRoom", () => leaveRoom(socket));

  socket.on("disconnect", () => leaveRoom(socket));
});

app.get("/health", (_req, res) => {
  res.json({
    ok: true,
    rooms: rooms.size
  });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Undead Outpost room server listening on ${PORT}`);
});
  
