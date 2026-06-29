const socket = io();

const canvas = document.querySelector("#board");
const context = canvas.getContext("2d");
const colorPicker = document.querySelector("#colorPicker");
const sizePicker = document.querySelector("#sizePicker");
const clearButton = document.querySelector("#clearButton");
const undoButton = document.querySelector("#undoButton");
const redoButton = document.querySelector("#redoButton");
const downloadButton = document.querySelector("#downloadButton");
const userCount = document.querySelector("#userCount");
const cursorLayer = document.querySelector("#cursorLayer");

let isDrawing = false;
let lastLocalPoint = null;
let actions = [];
const remotePoints = new Map();
const remoteCursors = new Map();

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;

  canvas.width = Math.floor(rect.width * scale);
  canvas.height = Math.floor(rect.height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.lineCap = "round";
  context.lineJoin = "round";

  replayActions();
}

function getPoint(event) {
  const rect = canvas.getBoundingClientRect();
  const source = event.touches ? event.touches[0] : event;

  return {
    x: source.clientX - rect.left,
    y: source.clientY - rect.top,
    color: colorPicker.value,
    size: Number(sizePicker.value)
  };
}

function drawLine(from, to) {
  context.strokeStyle = to.color;
  context.lineWidth = to.size;
  context.beginPath();
  context.moveTo(from.x, from.y);
  context.lineTo(to.x, to.y);
  context.stroke();
}

function clearCanvas() {
  const scale = window.devicePixelRatio || 1;
  context.clearRect(0, 0, canvas.width / scale, canvas.height / scale);
}

function replayActions() {
  clearCanvas();

  for (const action of actions) {
    if (action.type === "clear") {
      clearCanvas();
      continue;
    }

    const { points } = action;

    for (let i = 1; i < points.length; i++) {
      drawLine(points[i - 1], points[i]);
    }
  }
}

function downloadCanvas() {
  const exportCanvas = document.createElement("canvas");
  const exportContext = exportCanvas.getContext("2d");

  exportCanvas.width = canvas.width;
  exportCanvas.height = canvas.height;
  exportContext.fillStyle = "#ffffff";
  exportContext.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  exportContext.drawImage(canvas, 0, 0);

  exportCanvas.toBlob((blob) => {
    if (!blob) return;

    const link = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    const objectUrl = URL.createObjectURL(blob);

    link.href = objectUrl;
    link.download = `pizarra-${date}.png`;
    link.click();
    URL.revokeObjectURL(objectUrl);
  }, "image/png");
}

function startDrawing(event) {
  event.preventDefault();
  isDrawing = true;
  lastLocalPoint = getPoint(event);
  socket.emit("draw:start", lastLocalPoint);
}

function draw(event) {
  if (!isDrawing) return;

  event.preventDefault();
  const currentPoint = getPoint(event);
  drawLine(lastLocalPoint, currentPoint);
  socket.emit("draw:move", currentPoint);
  lastLocalPoint = currentPoint;
}

function stopDrawing() {
  if (!isDrawing) return;

  isDrawing = false;
  lastLocalPoint = null;
  socket.emit("draw:end");
}

function colorFromUserId(userId) {
  let hash = 0;

  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }

  return `hsl(${Math.abs(hash) % 360}, 70%, 45%)`;
}

function getRemoteCursor(userId) {
  let cursor = remoteCursors.get(userId);

  if (!cursor) {
    cursor = document.createElement("div");
    cursor.className = "remoteCursor";
    cursor.style.setProperty("--cursor-color", colorFromUserId(userId));

    const label = document.createElement("span");
    label.className = "remoteCursorLabel";
    label.textContent = userId.slice(0, 4);
    cursor.appendChild(label);

    cursorLayer.appendChild(cursor);
    remoteCursors.set(userId, cursor);
  }

  return cursor;
}

function removeRemoteCursor(userId) {
  const cursor = remoteCursors.get(userId);

  if (cursor) {
    cursor.remove();
    remoteCursors.delete(userId);
  }
}

function updateUndoRedo(state) {
  if (!state) return;

  undoButton.disabled = !state.canUndo;
  redoButton.disabled = !state.canRedo;
}

window.addEventListener("resize", resizeCanvas);

canvas.addEventListener("mousedown", startDrawing);
canvas.addEventListener("mousemove", draw);
window.addEventListener("mouseup", stopDrawing);

canvas.addEventListener("touchstart", startDrawing, { passive: false });
canvas.addEventListener("touchmove", draw, { passive: false });
window.addEventListener("touchend", stopDrawing);

canvas.addEventListener("mousemove", (event) => {
  const point = getPoint(event);
  socket.emit("cursor:move", { x: point.x, y: point.y });
});

canvas.addEventListener("mouseleave", () => {
  socket.emit("cursor:leave");
});

clearButton.addEventListener("click", () => {
  socket.emit("canvas:clear");
});

undoButton.addEventListener("click", () => {
  socket.emit("history:undo");
});

redoButton.addEventListener("click", () => {
  socket.emit("history:redo");
});

downloadButton.addEventListener("click", downloadCanvas);

socket.on("draw:start", ({ userId, point }) => {
  remotePoints.set(userId, point);
});

socket.on("draw:move", ({ userId, point }) => {
  const lastRemotePoint = remotePoints.get(userId);

  if (lastRemotePoint) {
    drawLine(lastRemotePoint, point);
  }

  remotePoints.set(userId, point);
});

socket.on("draw:end", ({ userId }) => {
  remotePoints.delete(userId);
});

socket.on("state:sync", (payload) => {
  actions = payload.actions;
  replayActions();
  updateUndoRedo(payload.undoRedoState);
});

socket.on("history:commit", ({ action }) => {
  actions.push(action);

  if (action.userId === socket.id) {
    redoButton.disabled = true;
    undoButton.disabled = false;
  }
});

socket.on("history:sync", ({ actions: nextActions }) => {
  actions = nextActions;
  replayActions();
});

socket.on("history:state", updateUndoRedo);

socket.on("canvas:clear", () => {
  clearCanvas();
});

socket.on("user:count", (count) => {
  userCount.textContent = count;
});

socket.on("cursor:move", ({ userId, point }) => {
  const cursor = getRemoteCursor(userId);
  cursor.style.transform = `translate(${point.x}px, ${point.y}px)`;
});

socket.on("cursor:leave", ({ userId }) => {
  removeRemoteCursor(userId);
});

resizeCanvas();
