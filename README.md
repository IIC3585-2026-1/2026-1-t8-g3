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

## Funciones de colaboracion

- Estado al conectar: el servidor mantiene un historial de acciones y lo envia a cada cliente nuevo (para ver dibujos anteriores a su ingreso).
- Cursores remotos: al mover el mouse sobre el lienzo, la posicion se comparte con los demas y se muestra como un marcador de color por usuario.
- Deshacer / Rehacer: cada usuario solo puede deshacer o rehacer sus propios trazos.
- Exportar PNG: descarga una copia de la pizarra con fondo blanco sin modificar el lienzo compartido.

## Archivos principales

- `server.js`: servidor Express y eventos de Socket.IO.
- `public/index.html`: estructura de la interfaz.
- `public/app.js`: captura mouse/touch, dibuja en canvas y envia/recibe eventos.
- `public/styles.css`: estilos de la pizarra.
