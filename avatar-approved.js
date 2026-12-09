/* Carrera3D: secuencias gráficas aprobadas por Manu, NO captura de movimiento.
 * Conserva el reloj común solo para controles de reproducción; NO garantiza
 * correspondencia de articulaciones ni de fase con el mocap. Carter et al. (2024),
 * University of Bath, doi:10.15125/BATH-01341, CC BY 4.0 (datos del visor).
 */
'use strict';
const AvatarApproved = (() => {
  function dispose(a) {
    if (a) for (const im of a.images) { if (typeof im.close === 'function') im.close(); else im.removeAttribute?.('src'); }
  }
  async function decode(blob, signal) {
    let im;
    if (typeof createImageBitmap === 'function') {
      try { im = await createImageBitmap(blob); } catch (_) { /* fallback */ }
    }
    if (!im) {
      const url = URL.createObjectURL(blob);
      try { im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; }); }
      finally { URL.revokeObjectURL(url); }
    }
    if (signal.aborted) { dispose({images:[im]}); throw new DOMException('Cancelado','AbortError'); }
    return im;
  }
  async function load(n, signal) {
    if (n !== 1 && n !== 2) throw Error('Avatar inválido');
    const base = `approved-avatars/${n}/`;
    const response = await fetch(base+'frames.json', {signal});
    if (!response.ok) throw Error('HTTP '+response.status+' frames.json');
    const m = await response.json();
    if (m.frames !== 12 || m.width !== (n===1?312:362) || m.height !== (n===1?444:362) ||
        !Number.isFinite(m.ground) || m.ground<=0 || m.ground>m.height ||
        !Number.isFinite(m.standingPixels) || m.standingPixels<=0 || m.standingPixels>m.height) throw Error('Manifiesto inválido');
    const images = new Array(12);
    let next=0;
    async function worker() {
      for (;;) {
        if(signal.aborted) throw new DOMException('Cancelado','AbortError');
        const i=next++;
        if(i>=images.length) return;
        const r=await fetch(base+'f'+String(i+1).padStart(2,'0')+'.png',{signal});
        if(!r.ok) throw Error('HTTP '+r.status+' fotograma '+i);
        const im=await decode(await r.blob(),signal);
        if(im.width!==m.width || im.height!==m.height) {dispose({images:[im]});throw Error('Dimensiones inválidas');}
        images[i]=im;
      }
    }
    // Esperar incluso a los trabajadores fallidos para liberar todas las imágenes.
    const results=await Promise.allSettled([worker(),worker(),worker()]);
    const failed=results.find(r=>r.status==='rejected');
    if(failed || signal.aborted) {dispose({images:images.filter(Boolean)});throw failed?.reason || new DOMException('Cancelado','AbortError');}
    return {n,m,images};
  }
  function frameIndex(t, duration, count) {
    const phase=((t%duration)+duration)%duration/duration;
    return Math.min(count-1,Math.floor(phase*count));
  }
  function draw(ctx,a,t,W,H,sc) {
    // Ritmo de los vídeos aprobados: duración original de cada fotograma (mujer 240 ms, hombre 120 ms),
    // escalada por el reloj de reproducción (velocidad y pausa). No hay sincronía con el mocap.
    const durations=a.m.originalFrameDurationsMs||[];
    const total=durations.reduce((x,y)=>x+y,0)/1000;
    const im=a.images[frameIndex(t,total>0?total:a.images.length*0.12,a.images.length)];
    const k=1700*sc/a.m.standingPixels;
    ctx.save();
    // Fondo del visor (oscuro): los fotogramas son transparentes. Los de la mujer se recortaron
    // del fondo claro original; los originales están en approved-avatars/2/original-fondo-claro/.
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    const floor=H*.52+900*sc;
    ctx.drawImage(im,W/2-a.m.width*k/2,floor-a.m.ground*k,a.m.width*k,a.m.height*k);
    ctx.restore();
  }
  return {load,dispose,draw,frameIndex};
})();
