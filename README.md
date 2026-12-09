# carrera3d

Visor 3D interactivo de una corredora, con datos reales de captura de movimiento.

**Web:** https://mmanumar.github.io/carrera3d/

## Uso

- **Girar:** arrastra con un dedo (o el ratón) a derecha/izquierda para rodear la figura, y arriba/abajo para subir o bajar la cámara.
- **Zoom:** pellizco con dos dedos, rueda del ratón o botones de zoom (0,5 a 4); disponible en todos los modos.
- **Velocidad:** botones grandes **+** y **−** sobre la imagen; también velocidades fijas (x0,1 a x1) y pausa. Giro automático solo en modo esqueleto.
- **Avatar 1 / Avatar 2:** muestran los fotogramas extraídos de los MP4 de `avatar-videos/`, sobre fondo blanco y con cámara lateral fija. Cada archivo contiene las 273 muestras a 125 fps y dura 2,184 s. A ×0,25 el ciclo dura 8,736 s.
- **Controles:** la velocidad y la pausa se aplican al reproductor. El zoom escala el fotograma de forma uniforme. Al cambiar de representación se conserva la fase del ciclo y al volver al esqueleto se recupera la cámara anterior.
- **Reproducción:** sirve el directorio por HTTP (por ejemplo, `python3 -m http.server 3000`). El visor de avatares usa hojas JPEG y funciona sin decodificación H.264. La cadencia visible depende de la pantalla.

## Datos

Carter, Chen, Cazzola, Trewartha y Preatoni (2024), University of Bath.
doi:[10.15125/BATH-01341](https://doi.org/10.15125/BATH-01341), licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Corredora P002 a 12,4 km/h en cinta (`P002_flatrun_norm_1.c3d`, 250 Hz). Se usan las
posiciones reales x, y, z de pelvis, hombros, codos, muñecas, rodilla derecha, tobillos,
talones y pies durante 3 zancadas consecutivas (2,2 s, reproducción a 125 Hz).
Longitudes de segmento fijas (media del ensayo); caderas, cabeza, manos y rodilla
izquierda calculadas/estimadas (la página lo detalla).

## Técnica

Sin librerías: `index.html` y `app.js` contienen el visor. El esqueleto se obtiene de
`runner-data.js` y los avatares dibujan las hojas JPEG de `avatar-videos/frames/` en el lienzo. Para regenerarlas desde
los MP4 originales, ejecuta desde la raíz del proyecto:

```sh
mkdir -p avatar-videos/frames
for avatar in 1 2; do
  ffmpeg -i "avatar-videos/avatar_${avatar}_1x_real.mp4" \
    -vf "crop=576:912:316:72,scale=288:456:flags=lanczos" \
    -frames:v 1 -q:v 3 "avatar-videos/frames/avatar_${avatar}_poster.jpg"
  ffmpeg -i "avatar-videos/avatar_${avatar}_1x_real.mp4" \
    -vf "crop=576:912:316:72,scale=288:456:flags=lanczos,tile=6x4:nb_frames=24:color=white" \
    -fps_mode passthrough -q:v 7 -start_number 0 "avatar-videos/frames/avatar_${avatar}_%02d.jpg"
done
```
