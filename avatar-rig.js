/* Carrera3D: rig 2D texturizado. La animación utiliza exclusivamente pose(t)
 * de runner-data.js. Carter et al. (2024), University of Bath,
 * doi:10.15125/BATH-01341, CC BY 4.0. Avatares decorativos de Manu.
 * Sin librerías. El lado L (izquierdo) es siempre el cercano en la vista 90°.
 */
'use strict';
const AvatarRig = (()=>{
  const add=(a,b)=>[a[0]+b[0],a[1]+b[1]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1]], mul=(a,k)=>[a[0]*k,a[1]*k];
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1], norm=a=>Math.hypot(a[0],a[1]), unit=a=>mul(a,1/Math.max(1e-8,norm(a))), perp=a=>[-a[1],a[0]], lerp=(a,b,t)=>add(a,mul(sub(b,a),t));
  const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
  const keys=['head','neck','torso','leg','shoe','arm','hand','legR','shoeR','armR','handR'];
  async function load(n, signal) {
    const base='rig-assets/'+n+'/';
    const response=await fetch(base+'parts.json',{signal});if(!response.ok)throw Error('HTTP '+response.status+' parts.json');
    const manifest=await response.json();const images={};
    try {
      const settled=await Promise.allSettled(keys.map(async key=>{
        const r=await fetch(base+key+'.png',{signal});if(!r.ok)throw Error('HTTP '+r.status+' '+key);
        const blob=await r.blob();let image;
        if(typeof createImageBitmap==='function'){try{image=await createImageBitmap(blob)}catch(e){}}
        if(!image){const url=URL.createObjectURL(blob);try{image=new Image();await new Promise((ok,no)=>{image.onload=ok;image.onerror=no;image.src=url})}finally{URL.revokeObjectURL(url)}}
        if(signal?.aborted){image.close?.();throw new DOMException('Cancelado','AbortError')}
        const meta=manifest[key.replace(/R$/,'')];
        if(!meta || !Array.isArray(meta.offset) || !Array.isArray(meta.size) || (image.width||image.naturalWidth)!==meta.size[0] || (image.height||image.naturalHeight)!==meta.size[1]) {image.close?.();throw Error('Textura inválida '+key)}
        images[key]=image;
      }));
      const failure=settled.find(x=>x.status==='rejected');if(failure)throw failure.reason;
      if(signal?.aborted)throw new DOMException('Cancelado','AbortError');
    } catch(e) {for(const i of Object.values(images))i.close?.();throw e}
    return {manifest,images,n};
  }
  function dispose(rig){if(rig)for(const i of Object.values(rig.images))i.close?.()}
  // Affine map from three actual source points to destination points. No pose inference.
  function matrix(src,dst){
    const u=sub(src[1],src[0]),v=sub(src[2],src[0]),U=sub(dst[1],dst[0]),V=sub(dst[2],dst[0]);
    const d=u[0]*v[1]-u[1]*v[0];if(Math.abs(d)<1e-6)return null;
    const a=(U[0]*v[1]-V[0]*u[1])/d,c=(V[0]*u[0]-U[0]*v[0])/d;
    const b=(U[1]*v[1]-V[1]*u[1])/d,e=(V[1]*u[0]-U[1]*v[0])/d;
    return [a,b,c,e,dst[0][0]-a*src[0][0]-c*src[0][1],dst[0][1]-b*src[0][0]-e*src[0][1]];
  }
  function paint(ctx,rig,key,m,clip){
    if(!m||m.some(x=>!Number.isFinite(x)))return;
    const meta=rig.manifest[key.replace(/R$/,'')];const im=rig.images[key];
    ctx.save();
    if(clip){
      // Slight overdraw on the interior mesh seams only. The texture's alpha defines the silhouette.
      const c=mul(add(add(clip[0],clip[1]),clip[2]),1/3);
      const q=clip.map(p=>add(p,mul(unit(sub(p,c)),0.65)));
      ctx.beginPath();ctx.moveTo(...q[0]);ctx.lineTo(...q[1]);ctx.lineTo(...q[2]);ctx.closePath();ctx.clip();
    }
    ctx.transform(...m);ctx.drawImage(im,...meta.offset);ctx.restore();
  }
  function part(ctx,rig,key,A,B,w){
    const m=rig.manifest[key.replace(/R$/,'')],a=m.a,b=m.b;
    const n=perp(unit(sub(b,a))),N=perp(unit(sub(B,A)));
    paint(ctx,rig,key,matrix([a,b,add(a,n)],[A,B,add(A,mul(N,w))]));
  }
  function lineAt(j,t){return t<=1?lerp(j[0],j[1],t):lerp(j[1],j[2],t-1)}
  function tangent(j,t){
    const a=unit(sub(j[1],j[0])),b=unit(sub(j[2],j[1]));
    return unit(lerp(a,b,smooth((t-.82)/.36)));
  }
  function strip(ctx,rig,key,j,w){
    const m=rig.manifest[key.replace(/R$/,'')];const src=[],dst=[];
    for(const [t,r] of m.rows){
      const a=lineAt(m.j,t),b=lineAt(j,t),ns=mul(perp(tangent(m.j,t)),r),nd=mul(perp(tangent(j,t)),r*w);
      src.push([sub(a,ns),a,add(a,ns)]);dst.push([sub(b,nd),b,add(b,nd)]);
    }
    for(let i=0;i<src.length-1;i++)for(let c=0;c<2;c++){
      const corners=[[i,c],[i,c+1],[i+1,c+1],[i+1,c]];
      for(const tri of [[0,1,2],[0,2,3]]){
        const S=tri.map(k=>src[corners[k][0]][corners[k][1]]),D=tri.map(k=>dst[corners[k][0]][corners[k][1]]);
        paint(ctx,rig,key,matrix(S,D),D);
      }
    }
  }
  function foot(ctx,rig,key,ank,heel,toe){
    const m=rig.manifest.shoe;
    paint(ctx,rig,key,matrix([m.a,m.heel,m.toe],[ank,heel,toe]));
  }
  function draw(ctx,rig,P,sc,debug=false){
    // All points are the CURRENT interpolated mocap sample projected by the existing viewer.
    // There is no independent sprite cycle or phase accumulator.
    const w=sc/.4*.84;
    const p=k=>P[k].slice(0,2);
    function leg(side){const s=side==='R'?'R':'';const a=p('hip'+side),b=p('knee'+side),c=p('ank'+side);strip(ctx,rig,'leg'+s,[a,b,c],w);foot(ctx,rig,'shoe'+s,c,p('heel'+side),p('toe'+side));}
    function arm(side){const s=side==='R'?'R':'';const a=p('sh'+side),b=p('el'+side),c=p('wr'+side);strip(ctx,rig,'arm'+s,[a,b,c],w*.94);part(ctx,rig,'hand'+s,c,p('ha'+side),w);}
    // Fixed anatomical layering. Never sort legs by horizontal position or phase.
    leg('R');arm('R');
    part(ctx,rig,'torso',p('neck'),p('pelvis'),w);
    // Only the visual head/neck is lengthened. The skeleton and all data remain untouched.
    const neck=p('neck'),head=p('head'),axis=unit(sub(head,neck));
    const raised=add(head,mul(axis,65*sc));
    const hm=rig.manifest.head;
    const base=add(raised,mul(axis,-norm(sub(hm.b,hm.a))*w));
    // Head is moved as a rigid illustration; only the separate neck patch is lengthened.
    part(ctx,rig,'neck',add(neck,mul(axis,-5*sc)),add(base,mul(axis,24*sc)),w);
    part(ctx,rig,'head',base,raised,w);
    leg('L');arm('L');
    if(debug){
      ctx.save();ctx.lineWidth=1.2;ctx.strokeStyle='#ff8a1f';ctx.fillStyle='#ff8a1f';
      for(const s of ['L','R']){ctx.strokeStyle=ctx.fillStyle=s==='L'?'#ff8a1f':'#22c7e6';for(const pair of [['hip','knee'],['knee','ank'],['ank','heel'],['heel','toe'],['sh','el'],['el','wr'],['wr','ha']]){ctx.beginPath();ctx.moveTo(...p(pair[0]+s));ctx.lineTo(...p(pair[1]+s));ctx.stroke();}for(const j of ['hip','knee','ank','heel','toe','sh','el','wr','ha']){ctx.beginPath();ctx.arc(...p(j+s),2.6,0,Math.PI*2);ctx.fill()}}
      ctx.restore();
    }
  }
  return {load,dispose,draw};
})();
