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

io.on("connection", (socket) => {
  console.log(`Usuario conectado: ${socket.id}`);

  socket.broadcast.emit("user:connected", {
    id: socket.id,
    connectedUsers: io.engine.clientsCount
  });

  socket.emit("user:count", io.engine.clientsCount);
  socket.broadcast.emit("user:count", io.engine.clientsCount);

  socket.on("draw:start", (point) => {
    socket.broadcast.emit("draw:start", {
      userId: socket.id,
      point
    });
  });

  socket.on("draw:move", (point) => {
    socket.broadcast.emit("draw:move", {
      userId: socket.id,
      point
    });
  });

  socket.on("draw:end", () => {
    socket.broadcast.emit("draw:end", {
      userId: socket.id
    });
  });

  socket.on("canvas:clear", () => {
    io.emit("canvas:clear");
  });

  socket.on("disconnect", () => {
    console.log(`Usuario desconectado: ${socket.id}`);
    socket.broadcast.emit("user:count", io.engine.clientsCount);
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
