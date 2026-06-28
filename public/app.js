const socket = io();

const canvas = document.querySelector("#board");
const context = canvas.getContext("2d");
const colorPicker = document.querySelector("#colorPicker");
const sizePicker = document.querySelector("#sizePicker");
const clearButton = document.querySelector("#clearButton");
const userCount = document.querySelector("#userCount");

let isDrawing = false;
let lastLocalPoint = null;
const remotePoints = new Map();

function resizeCanvas() {
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const rect = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;

  canvas.width = Math.floor(rect.width * scale);
  canvas.height = Math.floor(rect.height * scale);
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.lineCap = "round";
  context.lineJoin = "round";

  if (image.width > 0 && image.height > 0) {
    context.putImageData(image, 0, 0);
  }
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

function clearCanvas() {
  context.clearRect(0, 0, canvas.width, canvas.height);
}

window.addEventListener("resize", resizeCanvas);

canvas.addEventListener("mousedown", startDrawing);
canvas.addEventListener("mousemove", draw);
window.addEventListener("mouseup", stopDrawing);

canvas.addEventListener("touchstart", startDrawing, { passive: false });
canvas.addEventListener("touchmove", draw, { passive: false });
window.addEventListener("touchend", stopDrawing);

clearButton.addEventListener("click", () => {
  socket.emit("canvas:clear");
});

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

socket.on("canvas:clear", clearCanvas);

socket.on("user:count", (count) => {
  userCount.textContent = count;
});

resizeCanvas();
