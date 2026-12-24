/* BrikWild skin editor — all pixels are stored and processed locally in the browser.
   Mesh proportions and face coordinates correspond to the native humanoid rig.
   One atlas contract drives painting, validation, previews and export. */
'use strict';
(() => {
  const SIZE=128, WIDTH=10, SHIFT=64, MAX_BYTES=192*1024;
  const parts=[['Head',0,12],['Torso',14,18],['Left arm',34,20],['Right arm',56,20],['Left leg',78,22],['Right leg',102,22]];
  const faces=['Front','Right','Back','Left','Top','Bottom'];
  const starters=[
    ['Woodland Ranger','RangerMale','Male-styled'],['Forge Artisan','ArtisanMale','Male-styled'],['Coastal Voyager','VoyagerMale','Male-styled'],
    ['Trail Ranger','RangerFemale','Female-styled'],['Archive Scholar','ScholarFemale','Female-styled'],['Harbour Voyager','VoyagerFemale','Female-styled']
  ];
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const paint=$('#paint'), preview=$('#preview'), atlas=$('#atlas'), paintCtx=paint.getContext('2d');
  const texture=document.createElement('canvas'); texture.width=texture.height=SIZE;
  const textureCtx=texture.getContext('2d',{willReadFrequently:true});
  const mask=new Uint8Array(SIZE*SIZE);
  function rect(part,face,layer){return {x:layer*SHIFT+face*WIDTH,y:parts[part][1],w:WIDTH,h:face<4?parts[part][2]:10};}
  for(let p=0;p<6;p++)for(let f=0;f<6;f++)for(let l=0;l<2;l++){
    const r=rect(p,f,l);
    for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++)mask[y*SIZE+x]=l?2:1;
  }
  let pixels=null, selected=-1, part=0, face=0, layer=0, tool='brush', color=[165,201,107,255];
  let undoStack=[], redoStack=[], request=0, loading=false, yaw=25, pitch=12, previewDrag=null;
  let stroke=null, cursor=null, dirty=false;
  const templateData=[];
  const swatches=['#efe4cd','#d6a27b','#a77854','#80543b','#634432','#3b302d','#9b573a','#b18146','#d7b368','#9c7847','#41604a','#39706a','#426e89','#334d6b','#625077','#82434e','#b34447','#292529','#f7f8ee','#bbf54d'];
  function setStatus(message,error=false){const s=$('#status');s.textContent=message;s.classList.toggle('error',error);}
  function setColor(hex){$('#color').value=hex;$('#color-value').value=hex.toUpperCase();color=[parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16),255];}
  for(const hex of swatches){const b=document.createElement('button');b.type='button';b.className='swatch';b.style.background=hex;b.title=hex;b.setAttribute('aria-label','Paint colour '+hex);b.onclick=()=>setColor(hex);$('#swatches').append(b);}
  const rgba=(data,x,y)=>data.slice((y*SIZE+x)*4,(y*SIZE+x)*4+4);
  const equal=(a,b)=>a.every((v,i)=>v===b[i]);
  function replaceTexture(){textureCtx.putImageData(new ImageData(new Uint8ClampedArray(pixels),SIZE,SIZE),0,0);}
  function checker(ctx,x,y,w,h,size){ctx.fillStyle='#32443a';ctx.fillRect(x,y,w,h);ctx.fillStyle='#25352a';for(let j=0;j<Math.ceil(h/size);j++)for(let i=0;i<Math.ceil(w/size);i++)if((i+j)%2===0)ctx.fillRect(x+i*size,y+j*size,Math.min(size,w-i*size),Math.min(size,h-j*size));}
  function drawPaint(){
    const r=rect(part,face,layer), cell=Number($('#zoom').value);
    paint.width=r.w*cell;paint.height=r.h*cell;
    paint.style.width=paint.width+'px';
    paintCtx.imageSmoothingEnabled=false;
    checker(paintCtx,0,0,paint.width,paint.height,cell);
    if(pixels){
      if(layer){const base=rect(part,face,0);paintCtx.globalAlpha=.32;paintCtx.drawImage(texture,base.x,base.y,base.w,base.h,0,0,paint.width,paint.height);paintCtx.globalAlpha=1;}
      paintCtx.drawImage(texture,r.x,r.y,r.w,r.h,0,0,paint.width,paint.height);
    }
    if($('#grid').checked){
      paintCtx.strokeStyle='#14241fe0';paintCtx.lineWidth=1;paintCtx.beginPath();
      for(let x=1;x<r.w;x++){paintCtx.moveTo(x*cell+.5,0);paintCtx.lineTo(x*cell+.5,paint.height);}
      for(let y=1;y<r.h;y++){paintCtx.moveTo(0,y*cell+.5);paintCtx.lineTo(paint.width,y*cell+.5);}
      paintCtx.stroke();
    }
    if(cursor&&document.activeElement===paint){paintCtx.strokeStyle='#bbf54d';paintCtx.lineWidth=2;paintCtx.strokeRect(cursor[0]*cell+1,cursor[1]*cell+1,cell-2,cell-2);}
    $('#face-label').textContent=parts[part][0]+' · '+faces[face];$('#face-size').textContent=r.w+' × '+r.h;
  }
  function drawAtlas(){
    const ctx=atlas.getContext('2d'), scale=atlas.width/SIZE,r=rect(part,face,layer);
    checker(ctx,0,0,atlas.width,atlas.height,scale*2);ctx.imageSmoothingEnabled=false;
    if(pixels)ctx.drawImage(texture,0,0,atlas.width,atlas.height);
    ctx.strokeStyle='#ffffff24';ctx.lineWidth=1;
    for(let p=0;p<6;p++)for(let f=0;f<6;f++)for(let l=0;l<2;l++){
      const t=rect(p,f,l);ctx.strokeRect(t.x*scale+.5,t.y*scale+.5,t.w*scale-1,t.h*scale-1);
    }
    ctx.strokeStyle='#bbf54d';ctx.lineWidth=3;ctx.strokeRect(r.x*scale+1.5,r.y*scale+1.5,r.w*scale-3,r.h*scale-3);
  }
  // Native +Z forward; each face's upper left, upper right and lower left
  // match game UV axes. Orthographic projection preserves voxel proportions.
  const rad=d=>d*Math.PI/180;
  function projection(angle,elevation,size){
    const a=rad(angle),b=rad(elevation),c=Math.cos(a),s=Math.sin(a),cp=Math.cos(b),sp=Math.sin(b),k=size*.49;
    return ([x,y,z])=>{const px=x*c-z*s,pz=x*s+z*c,py=y-.755;return [size*.5+k*px,size*.5-k*(py*cp-pz*sp),py*sp+pz*cp];};
  }
  function box(part,cx,cy,cz,w,h,d,v0=0,v1=1){return {part,cx,cy,cz,w,h,d,v0,v1};}
  const anatomy=[box(1,0,.84,0,.55,.64,.33),box(0,0,1.33,.012,.42,.36,.36),
    box(2,-.34,.88,0,.17,.37,.19,0,.70),box(2,-.34,.66,.018,.145,.16,.17,.70,1),
    box(3,.34,.88,0,.17,.37,.19,0,.70),box(3,.34,.66,.018,.145,.16,.17,.70,1),
    box(4,-.15,.30,0,.19,.46,.21,0,.72),box(4,-.15,.085,.04,.22,.17,.27,.72,1),
    box(5,.15,.30,0,.19,.46,.21,0,.72),box(5,.15,.085,.04,.22,.17,.27,.72,1)];
  function surface(b,f,outer){
    const pad=outer?.008:0,x=b.cx-b.w/2-pad,X=b.cx+b.w/2+pad,y=b.cy-b.h/2-pad,Y=b.cy+b.h/2+pad,z=b.cz-b.d/2-pad,Z=b.cz+b.d/2+pad;
    switch(f){
      case 0:return [[x,Y,Z],[X,Y,Z],[x,y,Z],[0,0,1]];
      case 1:return [[X,Y,Z],[X,Y,z],[X,y,Z],[1,0,0]];
      case 2:return [[X,Y,z],[x,Y,z],[X,y,z],[0,0,-1]];
      case 3:return [[x,Y,z],[x,Y,Z],[x,y,z],[-1,0,0]];
      case 4:return [[x,Y,z],[X,Y,z],[x,Y,Z],[0,1,0]];
      default:return [[x,y,Z],[X,y,Z],[x,y,z],[0,-1,0]];
    }
  }
  function drawModel(canvas,source,angle,elevation){
    const ctx=canvas.getContext('2d'),size=canvas.width;ctx.clearRect(0,0,size,size);ctx.imageSmoothingEnabled=false;
    const project=projection(angle,elevation,size), zero=project([0,0,0]);
    const ground=project([0,0,0]);ctx.fillStyle='#080d0b76';ctx.beginPath();ctx.ellipse(ground[0],ground[1]+4,size*.22,size*.045,0,0,Math.PI*2);ctx.fill();
    const surfaces=[];
    for(const b of anatomy)for(let f=0;f<6;f++)for(let l=0;l<2;l++){
      // Internal limb junction caps are hidden by the neighbouring native piece.
      if(f===4&&b.v0>0||f===5&&b.v1<1)continue;
      const [p0,p1,p2,n]=surface(b,f,l===1);
      if(project(n)[2]-zero[2]<.0001)continue;
      const a=project(p0),u=project(p1),v=project(p2);
      const t=rect(b.part,f,l);
      if(f<4){t.y+=Math.round(t.h*b.v0);t.h=Math.round(rect(b.part,f,l).h*b.v1)-Math.round(rect(b.part,f,l).h*b.v0);}
      surfaces.push({a,u,v,t,depth:(u[2]+v[2])/2,shade:[.025,.16,.10,.13,0,.19][f],outer:l});
    }
    surfaces.sort((a,b)=>a.depth-b.depth||a.outer-b.outer);
    for(const q of surfaces){
      const {a,u,v,t}=q;
      ctx.save();ctx.setTransform((u[0]-a[0])/t.w,(u[1]-a[1])/t.w,(v[0]-a[0])/t.h,(v[1]-a[1])/t.h,a[0],a[1]);ctx.imageSmoothingEnabled=false;
      ctx.drawImage(source,t.x,t.y,t.w,t.h,0,0,t.w,t.h);
      if(!q.outer&&q.shade){ctx.fillStyle='rgba(0,0,0,'+q.shade+')';ctx.fillRect(0,0,t.w,t.h);}
      ctx.restore();
    }
  }
  function drawPreview(){if(pixels){drawModel(preview,texture,yaw,pitch);if(matchMedia('(max-width:800px)').matches)drawModel($('#mini-preview'),texture,yaw,pitch);}}
  matchMedia('(max-width:800px)').addEventListener('change',drawPreview);
  function historyButtons(){$('#undo').disabled=!undoStack.length;$('#redo').disabled=!redoStack.length;$('#export').disabled=!pixels||loading;}
  function render(){if(pixels){replaceTexture();drawPaint();drawAtlas();drawPreview();}else drawPaint();historyButtons();}
  function snapshot(data=pixels){return {pixels:data.slice(),selected,name:$('#skin-name').textContent};}
  function restore(state){pixels=state.pixels;selected=state.selected;$('#skin-name').textContent=state.name;$$('.template').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));}
  function saveHistory(snapshot){undoStack.push(snapshot);if(undoStack.length>64)undoStack.shift();redoStack=[];dirty=true;historyButtons();}
  function undo(){if(!undoStack.length||stroke)return;redoStack.push(snapshot());restore(undoStack.pop());dirty=true;render();setStatus('Change undone.');}
  function redo(){if(!redoStack.length||stroke)return;undoStack.push(snapshot());restore(redoStack.pop());dirty=true;render();setStatus('Change restored.');}
  $('#undo').onclick=undo;$('#redo').onclick=redo;
  function chooseTool(value){
    if(value==='eraser'&&!layer){setStatus('The base must remain opaque. Choose the raised layer to erase.',true);return;}
    tool=value;$$('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));
  }
  function chooseLayer(value){layer=value;$$('[data-layer]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.layer)===layer)));
    $('#layer-hint').textContent=layer?'Paint raised hair, seams and trims. Erase to reveal the base.':'Base is the opaque skin and clothing surface.';
    const eraser=$('[data-tool=eraser]');eraser.disabled=!layer;if(!layer&&tool==='eraser')chooseTool('brush');cursor=null;render();}
  $$('[data-layer]').forEach(b=>b.onclick=()=>chooseLayer(Number(b.dataset.layer)));
  $$('[data-tool]').forEach(b=>b.onclick=()=>chooseTool(b.dataset.tool));
  $('#part').onchange=e=>{part=e.target.selectedIndex;cursor=null;render();};
  $('#face').onchange=e=>{face=e.target.selectedIndex;cursor=null;render();};
  $('#color').oninput=e=>setColor(e.target.value);$('#grid').onchange=drawPaint;$('#zoom').oninput=drawPaint;
  function localPoint(e){
    const b=paint.getBoundingClientRect(),r=rect(part,face,layer);
    return [Math.max(0,Math.min(r.w-1,Math.floor((e.clientX-b.left)*r.w/b.width))),Math.max(0,Math.min(r.h-1,Math.floor((e.clientY-b.top)*r.h/b.height)))];
  }
  function writePixel(x,y,ink){const r=rect(part,face,layer);if(x<0||y<0||x>=r.w||y>=r.h)return false;
    const at=((r.y+y)*SIZE+r.x+x)*4;if(equal(pixels.subarray(at,at+4),ink))return false;pixels.set(ink,at);return true;
  }
  function line(x0,y0,x1,y1,ink){let dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,err=dx+dy,changed=false;
    while(true){changed=writePixel(x0,y0,ink)||changed;if(x0===x1&&y0===y1)break;const e=2*err;if(e>=dy){err+=dy;x0+=sx;}if(e<=dx){err+=dx;y0+=sy;}}return changed;
  }
  function flood(x,y,ink){const r=rect(part,face,layer),target=rgba(pixels,r.x+x,r.y+y);if(equal(target,ink))return false;let q=[[x,y]];
    while(q.length){const [px,py]=q.pop();if(px<0||py<0||px>=r.w||py>=r.h||!equal(rgba(pixels,r.x+px,r.y+py),target))continue;
      writePixel(px,py,ink);q.push([px-1,py],[px+1,py],[px,py-1],[px,py+1]);}return true;
  }
  function action(x,y){
    if(tool==='picker'){const r=rect(part,face,layer);let c=rgba(pixels,r.x+x,r.y+y);if(!c[3]&&layer){const b=rect(part,face,0);c=rgba(pixels,b.x+x,b.y+y);}setColor('#'+[...c.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join(''));chooseTool('brush');setStatus('Colour sampled.');return false;}
    if(tool==='fill')return flood(x,y,color);
    return writePixel(x,y,tool==='eraser'?[0,0,0,0]:color);
  }
  paint.addEventListener('pointerdown',e=>{
    if(!pixels||loading||stroke||e.button!==0)return;e.preventDefault();paint.focus({preventScroll:true});const [x,y]=localPoint(e);cursor=[x,y];
    if(tool==='picker'){action(x,y);drawPaint();return;}
    const before=snapshot();stroke={before,last:[x,y],changed:action(x,y),id:e.pointerId};paint.setPointerCapture(e.pointerId);render();
  });
  paint.addEventListener('pointermove',e=>{
    if(!stroke||e.pointerId!==stroke.id||tool==='fill')return;
    const [x,y]=localPoint(e),[lx,ly]=stroke.last;cursor=[x,y];if(x===lx&&y===ly)return;
    stroke.changed=line(lx,ly,x,y,tool==='eraser'?[0,0,0,0]:color)||stroke.changed;stroke.last=[x,y];render();
  });
  function finish(e){if(!stroke||e.pointerId!==stroke.id)return;if(stroke.changed){saveHistory(stroke.before);setStatus('Skin updated.');}stroke=null;}
  ['pointerup','pointercancel','lostpointercapture'].forEach(event=>paint.addEventListener(event,finish));
  paint.addEventListener('keydown',e=>{
    if(!pixels||loading)return;const r=rect(part,face,layer);cursor=cursor||[0,0];const dirs={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(dirs[e.key]){e.preventDefault();cursor=[Math.max(0,Math.min(r.w-1,cursor[0]+dirs[e.key][0])),Math.max(0,Math.min(r.h-1,cursor[1]+dirs[e.key][1]))];drawPaint();}
    else if(e.key===' '||e.key==='Enter'){e.preventDefault();const before=snapshot();if(action(...cursor)){saveHistory(before);render();}}
  });
  atlas.addEventListener('pointerdown',e=>{
    const b=atlas.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*SIZE/b.width),y=Math.floor((e.clientY-b.top)*SIZE/b.height);
    for(let p=0;p<6;p++)for(let f=0;f<6;f++)for(let l=0;l<2;l++){const r=rect(p,f,l);
      if(x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h){part=p;face=f;$('#part').selectedIndex=p;$('#face').selectedIndex=f;chooseLayer(l);return;}
    }
  });
  function rotate(amount){yaw=(yaw+amount+360)%360;drawPreview();}
  $('#turn-left').onclick=()=>rotate(-45);$('#turn-right').onclick=()=>rotate(45);$('#front-view').onclick=()=>{yaw=0;pitch=0;drawPreview();};$('#back-view').onclick=()=>{yaw=180;pitch=0;drawPreview();};
  preview.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();previewDrag={id:e.pointerId,x:e.clientX,y:e.clientY};preview.setPointerCapture(e.pointerId);});
  preview.addEventListener('pointermove',e=>{if(!previewDrag||e.pointerId!==previewDrag.id)return;yaw=(yaw+(e.clientX-previewDrag.x)*.8+360)%360;pitch=Math.max(-25,Math.min(35,pitch+(e.clientY-previewDrag.y)*.35));previewDrag.x=e.clientX;previewDrag.y=e.clientY;drawPreview();});
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>preview.addEventListener(ev,e=>{if(previewDrag&&previewDrag.id===e.pointerId)previewDrag=null;}));
  preview.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();rotate(e.key==='ArrowLeft'?-15:15);}});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&$('nav').classList.contains('open'))$('.menu').click();
    if(/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)||e.altKey)return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();if(e.shiftKey)redo();else undo();}
    else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y'){e.preventDefault();redo();}
    else if(!e.ctrlKey&&!e.metaKey){const keys={b:'brush',e:'eraser',f:'fill',i:'picker'};if(keys[e.key.toLowerCase()])chooseTool(keys[e.key.toLowerCase()]);}
  });
  $('.menu').onclick=()=>$('.menu').setAttribute('aria-expanded',String($('nav').classList.toggle('open')));
  function validate(data){
    if(data.length!==SIZE*SIZE*4)throw Error('Choose a 128 × 128 BrikWild PNG.');
    for(let i=0;i<mask.length;i++){const a=data[i*4+3];
      if(mask[i]===1&&a!==255)throw Error('The base layer has transparent pixels. Every base face must be fully opaque.');
      if(mask[i]===2&&a!==0&&a!==255)throw Error('Use fully transparent or fully opaque pixels on the raised layer.');
      if(!mask[i]&&a!==0)throw Error('Unused parts of the BrikWild atlas must remain transparent.');
    }
  }
  async function decode(src){
    const img=new Image();img.src=src;await img.decode();
    if(img.naturalWidth!==SIZE||img.naturalHeight!==SIZE)throw Error('Choose a 128 × 128 BrikWild PNG.');
    const c=document.createElement('canvas');c.width=c.height=SIZE;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
    const data=ctx.getImageData(0,0,SIZE,SIZE).data;validate(data);return {data,canvas:c};
  }
  function load(data,index,name,record=true){
    if(record&&pixels)saveHistory(snapshot());else{undoStack=[];redoStack=[];dirty=false;}
    pixels=data.slice();selected=index;$('#skin-name').textContent=name;
    $$('.template').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
    render();setStatus(name+' loaded. Select a face to begin painting.');
  }
  async function chooseStarter(i,record=true){
    if(stroke||loading)return;const ticket=++request;loading=true;historyButtons();
    try{const info=await (templateData[i]||=decode('assets/'+starters[i][1]+'.png'));
      if(ticket===request)load(info.data,i,starters[i][0],record);
    }catch(err){if(ticket===request)setStatus(err.message||'Starter skin could not load.',true);}
    finally{if(ticket===request){loading=false;historyButtons();}}
  }
  starters.forEach((s,i)=>{
    const button=document.createElement('button');button.type='button';button.className='template';button.setAttribute('aria-pressed',String(i===0));
    const art=document.createElement('canvas');art.width=art.height=144;button.append(art);
    const title=document.createElement('strong');title.textContent=s[0];button.append(title);
    const subtitle=document.createElement('span');subtitle.textContent=s[2];button.append(subtitle);button.onclick=()=>chooseStarter(i);$('#templates').append(button);
    templateData[i]=decode('assets/'+s[1]+'.png');templateData[i].then(data=>drawModel(art,data.canvas,24,10)).catch(()=>{});
  });
  $('#import').onclick=()=>$('#file').click();
  $('#file').onchange=async e=>{
    const file=e.target.files[0];e.target.value='';if(!file||stroke)return;const ticket=++request;loading=true;historyButtons();
    let url;
    try{
      if(file.size<33||file.size>MAX_BYTES)throw Error('Choose a 128 × 128 PNG under 192 KB.');
      const h=new Uint8Array(await file.slice(0,24).arrayBuffer()),sig=[137,80,78,71,13,10,26,10];
      if(!sig.every((v,i)=>h[i]===v)||h[12]!==73||h[13]!==72||h[14]!==68||h[15]!==82)throw Error('This is not a PNG image.');
      const view=new DataView(h.buffer);if(view.getUint32(16)!==SIZE||view.getUint32(20)!==SIZE)throw Error('Choose a 128 × 128 BrikWild PNG.');
      url=URL.createObjectURL(file);const info=await decode(url);
      if(ticket===request)load(info.data,-1,file.name);
    }catch(err){if(ticket===request)setStatus(err.message||'Skin could not be imported.',true);}
    finally{if(url)URL.revokeObjectURL(url);if(ticket===request){loading=false;historyButtons();}}
  };
  $('#export').onclick=()=>{if(!pixels||loading)return;
    try{validate(pixels);}catch(err){setStatus(err.message,true);return;}
    replaceTexture();texture.toBlob(blob=>{if(!blob){setStatus('PNG could not be created.',true);return;}
      const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='BrikWild_Skin.png';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);dirty=false;setStatus('BrikWild_Skin.png downloaded.');},'image/png');
  };
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
  chooseLayer(0);chooseStarter(0,false);
})();
