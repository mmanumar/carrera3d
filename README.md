# carrera3d

Visor 3D interactivo de una corredora, con datos reales de captura de movimiento.

**Web:** https://mmanumar.github.io/carrera3d/

## Uso

- **Girar:** arrastra con un dedo (o el ratón) a derecha/izquierda para rodear la figura, y arriba/abajo para subir o bajar la cámara.
- **Zoom:** pellizco con dos dedos (abrir acerca, cerrar aleja); rueda del ratón en ordenador.
- **Velocidad:** botones grandes **+** y **−** sobre la imagen; también velocidades fijas (x0,1 a Real), pausa y giro automático.
- **Avatar 1 / Avatar 2:** las dos ilustraciones limpias de perfil que aportó Manu (hombre y mujer), recortadas sin fondo y deformadas hueso a hueso con los ángulos reales del mocap en vista lateral. Se generan offline en 72 fotogramas por ciclo de zancada (carpetas `avatar1v2/` y `avatar2v2/`, WebP con transparencia y `frames.json`). Pulsar el mismo botón otra vez vuelve a las líneas. Con avatar la vista queda fija en Lateral; se mantienen zoom, velocidad y pausa. El avatar es decorativo, no dato de captura.

## Datos

Carter, Chen, Cazzola, Trewartha y Preatoni (2024), University of Bath.
doi:[10.15125/BATH-01341](https://doi.org/10.15125/BATH-01341), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Corredora P002 a 12,4 km/h en cinta (`P002_flatrun_norm_1.c3d`, 250 Hz). Se usan las
posiciones reales x, y, z de pelvis, hombros, codos, muñecas, rodilla derecha, tobillos,
talones y pies durante 3 zancadas consecutivas (2,2 s, reproducción a 125 Hz).
Longitudes de segmento fijas (media del ensayo); caderas, cabeza, manos y rodilla
izquierda calculadas/estimadas (la página lo detalla).

## Técnica

Sin librerías: `index.html` + `app.js` (renderer 3D propio sobre canvas 2D) +
`runner-data.js` (datos). Nada se envía desde la página.
