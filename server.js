const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || "127.0.0.1";

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));

const actions = [];
const redoStacks = new Map();
const activeStrokes = new Map();

function getRedoStack(userId) {
  if (!redoStacks.has(userId)) {
    redoStacks.set(userId, []);
  }

  return redoStacks.get(userId);
}

function findLastActionIndex(userId) {
  for (let i = actions.length - 1; i >= 0; i--) {
    if (actions[i].userId === userId) {
      return i;
    }
  }

  return -1;
}

function userRedoState(userId) {
  return {
    userId,
    canUndo: findLastActionIndex(userId) !== -1,
    canRedo: getRedoStack(userId).length > 0
  };
}

io.on("connection", (socket) => {
  console.log(`Usuario conectado: ${socket.id}`);

  socket.broadcast.emit("user:connected", {
    id: socket.id,
    connectedUsers: io.engine.clientsCount
  });

  socket.emit("user:count", io.engine.clientsCount);
  socket.broadcast.emit("user:count", io.engine.clientsCount);

  socket.emit("state:sync", {
    actions,
    undoRedoState: userRedoState(socket.id)
  });

  socket.on("draw:start", (point) => {
    activeStrokes.set(socket.id, { userId: socket.id, points: [point] });
    socket.broadcast.emit("draw:start", {
      userId: socket.id,
      point
    });
  });

  socket.on("draw:move", (point) => {
    const stroke = activeStrokes.get(socket.id);

    if (stroke) {
      stroke.points.push(point);
    }

    socket.broadcast.emit("draw:move", {
      userId: socket.id,
      point
    });
  });

  socket.on("draw:end", () => {
    const stroke = activeStrokes.get(socket.id);
    activeStrokes.delete(socket.id);

    if (stroke && stroke.points.length > 0) {
      const action = { type: "stroke", userId: socket.id, points: stroke.points };
      actions.push(action);
      getRedoStack(socket.id).length = 0;
      io.emit("history:commit", { action });
    }

    socket.broadcast.emit("draw:end", {
      userId: socket.id
    });

    socket.emit("history:state", userRedoState(socket.id));
  });

  socket.on("canvas:clear", () => {
    actions.push({ type: "clear", userId: socket.id });
    getRedoStack(socket.id).length = 0;
    io.emit("history:sync", { actions });
    socket.emit("history:state", userRedoState(socket.id));
  });

  socket.on("history:undo", () => {
    const index = findLastActionIndex(socket.id);

    if (index === -1) {
      socket.emit("history:state", userRedoState(socket.id));
      return;
    }

    const [action] = actions.splice(index, 1);
    getRedoStack(socket.id).push(action);
    io.emit("history:sync", { actions });
    socket.emit("history:state", userRedoState(socket.id));
  });

  socket.on("history:redo", () => {
    const stack = getRedoStack(socket.id);

    if (stack.length === 0) {
      socket.emit("history:state", userRedoState(socket.id));
      return;
    }

    actions.push(stack.pop());
    io.emit("history:sync", { actions });
    socket.emit("history:state", userRedoState(socket.id));
  });

  socket.on("cursor:move", (point) => {
    socket.broadcast.emit("cursor:move", {
      userId: socket.id,
      point
    });
  });

  socket.on("cursor:leave", () => {
    socket.broadcast.emit("cursor:leave", { userId: socket.id });
  });

  socket.on("disconnect", () => {
    console.log(`Usuario desconectado: ${socket.id}`);
    activeStrokes.delete(socket.id);
    socket.broadcast.emit("user:count", io.engine.clientsCount);
    socket.broadcast.emit("cursor:leave", { userId: socket.id });
  });
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`El puerto ${PORT} ya esta en uso.`);
    console.error(`Cierra el otro proceso o ejecuta con otro puerto: PORT=3001 pnpm dev`);
    process.exit(1);
  }

  throw error;
});

server.listen(PORT, HOST, () => {
  console.log(`Pizarra colaborativa lista en http://${HOST}:${PORT}`);
});
