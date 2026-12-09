# carrera3d

Visor 3D interactivo de una corredora, con datos reales de captura de movimiento.

**Web:** https://mmanumar.github.io/carrera3d/

## Uso

- **Girar:** arrastra con un dedo (o el ratón) a derecha/izquierda para rodear la figura, y arriba/abajo para subir o bajar la cámara.
- **Zoom:** pellizco con dos dedos, rueda del ratón o botones de zoom (0,5 a 4); disponible en todos los modos.
- **Velocidad:** botones grandes **+** y **−** sobre la imagen; también velocidades fijas (x0,1 a x1) y pausa. Giro automático solo en modo esqueleto.
- **Avatar 1 / Avatar 2:** las dos ilustraciones limpias de perfil que aportó Manu (hombre y mujer), recortadas sin fondo y deformadas hueso a hueso con los ángulos reales del mocap en vista lateral. Se generan offline en 72 fotogramas por ciclo de zancada (carpetas `avatar1v2/` y `avatar2v2/`, WebP con transparencia y `frames.json`). La vista lateral queda fija; se mantienen zoom, velocidad y pausa. Pulsar el mismo avatar otra vez o Esqueleto restaura la cámara anterior, incluso durante la carga. El avatar es decorativo, no dato de captura.
- **Carga:** se carga únicamente el avatar elegido, con tres solicitudes concurrentes y cancelación al cambiar de modo. Se muestra el esqueleto lateral mientras se prepara la secuencia; si hay un error se recupera el esqueleto y se puede reintentar. En móvil se reduce la resolución de la copia en memoria (75 %, o 50 % si el navegador informa de 2 GB de RAM o menos); los archivos originales y los 72 fotogramas no cambian. Esto puede reducir la nitidez con zoom alto.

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
