# Pizarra colaborativa

Base de una pizarra colaborativa en tiempo real usando Node.js, Express, Socket.IO y Canvas.

## Requisitos

- Node.js
- pnpm

## Instalacion

```bash
pnpm install
```

## Ejecutar

```bash
pnpm dev
```

Luego abre:

```text
http://localhost:3000
```

Para probar la colaboracion en tiempo real, abre la misma URL en dos ventanas o dos navegadores. Cuando una persona dibuja en el canvas, las coordenadas se envian al servidor por WebSocket y se retransmiten a los demas clientes conectados.

## Archivos principales

- `server.js`: servidor Express y eventos de Socket.IO.
- `public/index.html`: estructura de la interfaz.
- `public/app.js`: captura mouse/touch, dibuja en canvas y envia/recibe eventos.
- `public/styles.css`: estilos de la pizarra.
