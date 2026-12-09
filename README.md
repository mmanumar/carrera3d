# carrera3d

Visor 3D interactivo de una corredora, con datos reales de captura de movimiento.

**Web:** https://mmanumar.github.io/carrera3d/

## Uso

- **Girar:** arrastra con un dedo (o el ratón) a derecha/izquierda para rodear la figura, y arriba/abajo para subir o bajar la cámara.
- **Zoom:** pellizco con dos dedos, rueda del ratón o botones de zoom (0,5 a 4); disponible en todos los modos.
- **Velocidad:** botones grandes **+** y **−** sobre la imagen; también velocidades fijas (x0,1 a x1) y pausa. Giro automático solo en modo esqueleto.
- **Avatar 1 / Avatar 2:** ilustraciones de perfil de Manu con piezas texturizadas en `rig-assets/`. `avatar-rig.js` usa directamente los 22 puntos interpolados de `pose(t)` y la proyección lateral del visor. Las extremidades derechas se dibujan detrás y las izquierdas delante; no hay ciclo decorativo independiente. Solo se eleva gráficamente la cabeza y se ajusta el cuello, sin modificar los datos. La vista lateral queda fija; se mantienen zoom, velocidad y pausa. Pulsa el mismo avatar otra vez o Esqueleto para recuperar la cámara anterior. Los avatares son decorativos, no dato de captura.
- **Carga:** se cargan únicamente las 11 texturas del avatar seleccionado y su manifiesto, con cancelación y retorno al esqueleto si falla. Los antiguos WebP se conservan como respaldo, sin cargarse en este modo.
- **Tiempo:** un reloj común de tiempo transcurrido para ambas representaciones; el bucle consta de 273 muestras a 125 Hz (2,184 s). El render puede omitir imágenes en un dispositivo lento, pero no cambia la velocidad de la simulación. La pestaña oculta no acumula tiempo.

- **Diseño aprobado (prueba):** opción visual alternativa, desactivada inicialmente. Reproduce los 12 fotogramas de cada máster aprobado, conservados byte a byte en `approved-avatars/masters/`. Los PNG se extraen sin modificar los píxeles. La duración del bucle se normaliza a 2,184 s con el reloj existente; no equivale a sincronización articular ni de fase. Fondo claro para no recortar la ropa blanca del Avatar 2. Al desactivar la opción se recupera el rig anterior. No es dato de captura.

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
`runner-data.js` (datos) + `avatar-rig.js` (capas y deformación 2D) + `avatar-approved.js` (prueba de secuencias gráficas). Nada se envía desde la página.
