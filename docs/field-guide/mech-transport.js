/* BrikWild Mech Guide, Rev9.01b. Fixed teaching layouts, not a world simulator.
   Two independent, lazy-mounted labs reuse the original bench appearance.
   Transport rules are mirrored from VoxelRailway.Speed, VoxelGameMenu.Railway
   and VoxelHopper.TickHoppers. All model state is local and resets on reopening. */
(()=>{
'use strict';
const $=(el,q)=>el.querySelector(q), all=(el,q)=>[...el.querySelectorAll(q)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const toward=(v,target,d)=>v<target?Math.min(target,v+d):Math.max(target,v-d);
const palette={
 stone:['#acbec5','#748d99','#40555e'],
 iron:['#dbe9eb','#a7bbc3','#65808c'],
 dark:['#718993','#3b5057','#203339'],
 wood:['#d9ad73','#a56b39','#71492c'],
 gold:['#fff0a1','#edb459','#b47c31'],
 copper:['#ffbc78','#c77343','#884627'],
 green:['#c6f185','#7daf4f','#456a36']
};
function box(x,y,w,h,d,p){
 const [t,f,z]=palette[p];
 return '<g transform="translate('+x+' '+y+')" stroke="#091519" stroke-opacity=".55" stroke-linejoin="round">'+
 '<path fill="'+f+'" d="M0 0h'+w+'v-'+h+'H0Z"/><path fill="'+t+'" d="M0 -'+h+'l'+d+' -'+d+'h'+w+'l-'+d+' '+d+'Z"/><path fill="'+z+'" d="M'+w+' 0l'+d+' -'+d+'v-'+h+'l-'+d+' '+d+'Z"/></g>';
}
const group=(x,y,art)=>'<g transform="translate('+x+' '+y+')">'+art+'</g>';
const rect=(x,y,w,h,fill,extra='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" '+extra+'/>';
const label=(x,y,copy,fill='#dbe8df',size=15)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="'+size+'" font-weight="bold" fill="'+fill+'">'+copy+'</text>';
const line=(x1,y1,x2,y2,color,width,extra='')=>'<path d="M'+x1+' '+y1+' L'+x2+' '+y2+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" '+extra+'/>';
const svg=(art,h)=>'<svg viewBox="0 0 586 '+h+'" width="586" height="'+h+'" aria-hidden="true" focusable="false">'+art+'</svg>';
const button=(key,label)=>'<button type="button" data-act="'+key+'">'+label+'</button>';
const check=(key,label)=>'<label class="check"><input type="checkbox" data-key="'+key+'">'+label+'</label>';
const stat=(key,label,highlight=false)=>'<div><span>'+label+'</span><b '+(highlight?'class="gold" ':'')+'data-read="'+key+'">—</b></div>';
function mount(row,kind){
 const el=document.createElement('div');el.className='bench transport-bench';
 const hopper=kind.includes('hopper');
 const readouts=hopper?
  stat('source','Source above',true)+stat('hopper','Hopper capacity')+stat('chest','Chest capacity')+
  stat('lock','Mech signal')+stat('passes','8-tick windows')+stat('push','Items delivered'):
  stat('speed','Cart speed',true)+stat('route','Selected exit')+stat('lamp','Detector lamp')+
  stat('booster','Boosters')+stat('cart','Cart')+stat('cargo','Cargo');
 const controls=hopper?
  '<label class="cart-choice">Source<select data-key="source"><option value="furnace">Furnace output</option><option value="loose">Loose ingots above</option></select></label>'+
  button('run','Start simulation')+button('step','Advance 8 ticks')+check('lock','Power / lock hopper')+
  '<hr class="control-separator">'+button('fill','Fill chest')+button('free','Free 16 spaces')+button('jam','Prepare full backlog')+button('stock','Add 16 ingots'):
  '<label class="cart-choice">Cart<select data-key="cart"><option value="passenger">Passenger minecart</option><option value="cargo">Storage minecart</option></select></label>'+
  button('run','Start journey')+button('step','Advance 1 tick')+button('reverse','Reverse stopped cart')+
  '<hr class="control-separator">'+check('powered','Power both boosters')+check('turn','Power switch to turn')+
  check('incline','One-block incline')+check('gap','Remove last track before entry')+check('effort','Passenger forward input')+
  check('cargo','Load chest (16 ingots)');
 const hint=hopper?
  'One loaded, unlocked hopper gets one transfer pass every eight simulation ticks (0.4 seconds): first push one item, then pull one item from above if room remains. The model uses iron ingots (64 per stack), starts with ordinary furnace output ready, and excludes smelting time. The comparator bar shows the target level for the current fill; in the game its sampled output changes after a two-tick delay. Fill the chest, prepare a full backlog, then free space to see transfer resume.':
  'The two boosters are separately wired; the switch uses its own handle. The detector samples the cart before each movement tick, and the lamp stays lit for four ticks after the signal drops. This schematic uses native acceleration, corner travel, coasting and incline rules at 20 simulation ticks per second. Try a missing last segment, changing the points while occupied, or comparing the two cart types. Controls and cargo loading here are teaching shortcuts.';
 el.innerHTML='<div class="labtop"><span>⚡ Try it</span>'+button('reset','↺ Reset')+'</div><div class="stage"></div><div class="meter"><span>'+(hopper?'Comparator target':'Detector signal')+'</span><div class="bars" aria-hidden="true"></div><b data-read="'+(hopper?'comparator':'detector')+'">0 / 15</b></div><div class="result" role="status"></div>'+
 '<div class="transport-stats" aria-label="'+(hopper?'Storage and transfer readouts':'Railway readouts')+'">'+readouts+'</div>'+
 (hopper?'<div class="slot-title">Hopper inventory · 5 slots</div><div class="slot-row" aria-label="Hopper inventory"></div>':'')+
 '<div class="knobs">'+controls+'</div><div class="hint">'+hint+'</div>';
 $(row,'.transport-mount').append(el);
 const find=q=>$(el,q), act=k=>find('[data-act="'+k+'"]'), input=k=>find('[data-key="'+k+'"]');
 const val=(k,v)=>{const n=find('[data-read="'+k+'"]');if(n.textContent!==String(v))n.textContent=v;};
 function meter(key,level){
  val(key,level+' / 15');
  const bars=find('.bars');
  if(bars.dataset.level!==String(level)){bars.dataset.level=String(level);bars.innerHTML=Array.from({length:15},(_,i)=>i<level?'<i class="hot"></i>':'<i></i>').join('');}
 }
 function status(text){const n=find('.result');if(n.textContent!==text)n.textContent=text;}
 let s,timer=null;
 function stop(){if(timer!==null){clearInterval(timer);timer=null;}}
 function timerPolicy(){
  if(row.open&&!document.hidden&&s.running){if(timer===null)timer=setInterval(tick,hopper?400:50);}
  else stop();
 }
 function life(){
  if(!row.open){s.running=false;stop();}
  else timerPolicy();
 }
 const pause=()=>{s.running=false;stop();};
 /* -------- Railway model --------
    Seven track cells. Cell 2 can rise one block; cell 3 is a detector;
    cell 4 is a switch with two alternative exit endpoints.
    Branch geometry is a schematic plan, elevation only changes in cell 2. */
 function railInitial(){
  const cart=kind==='cargo'?'cargo':'passenger';
  return {cart,powered:kind!=='rail',turn:kind==='switch',actualTurn:kind==='switch',incline:kind==='rail'||kind==='project-rail',
   gap:false,effort:true,cargo:cart==='cargo',cell:0,t:.25,position:.25,velocity:0,facing:1,heading:1,
   detectorHigh:false,lamp:false,lampDue:null,ticks:0,
   branch:null,running:false,note:'Ready · start or advance one tick',started:false};
 }
 const railCell=()=>s.cell;
 const switchOccupied=()=>railCell()===4;
 const detector=()=>s.detectorHigh;
 function sampleCircuit(){
  s.ticks++;s.detectorHigh=railCell()===3;
  if(s.detectorHigh){s.lamp=true;s.lampDue=null;}
  else if(s.lamp){if(s.lampDue===null)s.lampDue=s.ticks+4;else if(s.ticks>=s.lampDue){s.lamp=false;s.lampDue=null;}}
  syncSwitch();
 }
 function railPoint(v,branch=false){
  const c=clamp(Math.floor(v),0,6),t=clamp(v-c,0,1),h=s.incline?45:0,base=158-h;
  let a=[58+67*c,158-(c>=3?h:0)],b=[58+67*(c+1),158-(c>=2?h:0)];
  if(c>=4&&branch){
   const nodes=[[326,base],[359,base+44],[402,base+86],[469,base+86]];
   a=nodes[c-4];b=nodes[c-3];
   // Quadratic segment joins the horizontal stem to the selected branch.
   if(c===4||c===5){const u=1-t,control=c===4?[b[0],a[1]]:[a[0],b[1]];return [u*u*a[0]+2*u*t*control[0]+t*t*b[0],u*u*a[1]+2*u*t*control[1]+t*t*b[1]];}
  }
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 }
 const routeFor=()=>railCell()<4?false:s.branch===null?s.actualTurn:s.branch;
 function speed(v,effort,powered,slope,dt,facing){
  if(powered){const sign=Math.abs(effort)>.01?Math.sign(effort):Math.abs(v)>.01?Math.sign(v):facing;return toward(v,sign*9,dt*7);}
  if(Math.abs(effort)>.01)return clamp(toward(v,effort*5,dt*5)-slope*dt*3,-7,7);
  return clamp(toward(v,0,dt*.55)-slope*dt*3,-7,7);
 }
 function syncSwitch(){if(!switchOccupied())s.actualTurn=s.turn;}
 // Native rail geometry uses a quadratic curve for a right-angle corner.
 // The schematic projection is separate; travel uses the logical block geometry.
 const curveCell=cell=>s.branch===true&&(cell===4||cell===5);
 function nativeTangentLength(cell,t){
  return curveCell(cell)?Math.hypot(1-t,t):s.incline&&cell===2?Math.SQRT2:1;
 }
 function nativeChord(cell,a,b){
  return curveCell(cell)?Math.hypot((b-a)*(1-(a+b)/2),(b-a)*(a+b)/2):Math.abs(b-a)*nativeTangentLength(cell,a);
 }
 function railStep(){
  const dt=.05,end=s.gap?6:7;
  sampleCircuit(); // Mechanisms run before TickVehicles, including detector and points.
  const c=railCell();
  if(!s.started){
   s.started=true;
   if(s.cart==='cargo'){s.velocity=s.facing*3.5;s.heading=s.facing;}
  }
  const power=s.powered&&(c===1||c===2),slope=s.incline&&c===2?Math.SQRT1_2:0,effort=s.cart==='passenger'&&s.effort?s.facing:0;
  s.velocity=speed(s.velocity,effort,power,slope,dt,s.heading);
  let dist=Math.abs(s.velocity)*dt,dir=Math.sign(s.velocity);
  if(Math.abs(s.velocity)<.00001){s.velocity=0;s.note='Stopped · no drive on this section';return pause();}
  // Match TickCart's bounded 0.075-block substeps and tangent/chord accounting.
  for(let i=0;i<20&&dist>.00001;i++){
   let edge=dir>0?1:0;
   if(Math.abs(s.t-edge)<.00001){
    const next=s.cell+dir;
    if(next<0||next>=end){
     s.velocity=0;s.note=s.gap&&dir>0?'Stopped · no matching next track':'Stopped · end of connected track';pause();break;
    }
    if(dir<0&&next===4&&s.branch!==s.actualTurn){
     s.velocity=0;s.note='Stopped · incoming track is not selected';pause();break;
    }
    s.cell=next;s.t=dir>0?0:1;
    if(dir>0&&next===4)s.branch=s.actualTurn;
    if(dir<0&&next===3)s.branch=null;
   }
   const step=Math.min(.075,dist),length=Math.max(.3,nativeTangentLength(s.cell,s.t));
   const nextT=clamp(s.t+dir*step/length,0,1);
   dist-=Math.max(.00001,nativeChord(s.cell,s.t,nextT));
   if(nextT!==s.t)s.heading=dir;
   s.t=nextT;s.position=s.cell+s.t;
  }
  if(s.velocity!==0)s.note=switchOccupied()&&s.actualTurn!==s.turn?'Points occupied · waiting for cart to clear':detector()?'Cart detected · lamp on':power?'Powered rail · accelerating':'Rolling along connected track';
 }
 function trackSegment(i,branch,color,active=true){
  const sample=Array.from({length:9},(_,n)=>railPoint(i+n/8,branch));
  let ties='',railA=[],railB=[];
  for(let j=0;j<sample.length;j++){
   const p=sample[j],prev=sample[Math.max(0,j-1)],next=sample[Math.min(sample.length-1,j+1)];
   const dx=next[0]-prev[0],dy=next[1]-prev[1],len=Math.hypot(dx,dy)||1,nx=-dy/len,ny=dx/len;
   const rail=(offset,drop=0)=>[p[0]+nx*offset,p[1]+ny*offset+drop];
   railA.push(rail(9));railB.push(rail(-9));
   if(j%2===1&&active){const a=rail(17,3),b=rail(-17,3);ties+=line(...a,...b,'#75503b',7,'stroke-linecap="square"')+line(...rail(16),...rail(-16),'#c4965d',5,'stroke-linecap="square"');}
  }
  const path=(pts,stroke,width)=>'<polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
  return ties+path(railA,active?'#33434a':'#273738',6)+path(railB,active?'#33434a':'#273738',6)+path(railA,color,active?3:2)+path(railB,color,active?3:2);
 }
 function railStage(){
  let out='';
  // Underlay and raised terrain. Branch paths remain level on the raised shelf.
  out+=rect(17,97,552,203,'#1b2c25','rx="11" stroke="#3e5748"');
  if(s.incline){out+='<path d="M192 158l67 -45h304v121H192Z" fill="#3e5245" stroke="#6c845c" stroke-width="2"/><path d="M192 234l67 -45h304v45Z" fill="#283b31"/>';}
  const booster=s.powered?'#f5cc77':'#ba7847',rail='#b8c6c5',off='#596d72',active='#f5ce73';
  // Source wires branch to two distinct boosts, and detector wire is separate.
  const signal=s.powered?'#ffc574':'#825940',sig=s.turn?'#ffc574':'#825940';
  const det=detector(), detectorColor=det?'#fff197':'#526d6a';
  const powerY=s.incline?105:117;
  out+=line(122,70,122,102,signal,3)+line(122,102,225,102,signal,3)+line(160,102,160,139,signal,3)+line(225,102,225,powerY+22,signal,3);
  const lampY=58;
  out+=line(292,lampY,292,s.incline?104:149,det?'#ffd579':'#546862',4)+box(280,lampY,24,24,7,s.lamp?'gold':'dark');
  out+=line(399,70,399,s.incline?98:143,sig,3)+line(399,s.incline?98:143,353,s.incline?98:143,sig,3);
  function lever(x,y,on){
   return group(x,y,box(-14,0,28,8,7,'stone')+'<g transform="rotate('+(on?28:-28)+' 0 -11)">'+box(-3,-8,6,22,4,'wood')+box(-7,-28,14,8,4,on?'gold':'copper')+'</g>');
  }
  out+=lever(122,70,s.powered)+label(122,20,'Boosters '+(s.powered?'on':'off'),'#edca80',13);
  out+=lever(399,70,s.turn)+label(399,20,'Switch '+(s.turn?'on':'off'),'#edca80',13);
  out+=label(292,20,s.lamp?'Lamp on':'Lamp off',s.lamp?'#fff197':'#b4c9bc',14);
  for(let i=0;i<4;i++)out+=trackSegment(i,false,i===1||i===2?booster:i===3?detectorColor:rail);
  // Both exits always exist; only the selected points are continuous and active.
  out+=trackSegment(4,!s.actualTurn,off,false)+trackSegment(4,s.actualTurn,active);
  for(let i=5;i<7;i++)for(let branch of [false,true]){
   if(s.gap&&i===6){
    const start=railPoint(6,branch),finish=railPoint(7,branch);
    out+=line(...start,...finish,'#d58c6e',2,'stroke-dasharray="4 5"');
   }else out+=trackSegment(i,branch,rail);
  }
  const stem=railPoint(4,false),straight=railPoint(6.45,false),branch=railPoint(6.45,true);
  out+=label(straight[0],straight[1]-20,'Straight',s.actualTurn?'#9bb0a5':'#efcc82',13)+label(branch[0],branch[1]+(s.incline?50:39),'Turn',s.actualTurn?'#efcc82':'#9bb0a5',13);
  out+=label(94,195,'Start','#a9bfb3',13)+label(160,211,'Powered','#efcc82',13)+label(224,230,s.incline?'Incline':'Level','#edca80',13)+label(293,s.incline?149:194,'Detector','#a9bfb3',13);
  if(s.gap)out+=label(516,83,'Track gap','#f1a48e',13);
  if(switchOccupied()&&s.actualTurn!==s.turn)out+=label(stem[0]+30,stem[1]-27,'Points held','#ffc574',13);
  // The cart travels on the logical centreline. Rotation illustrates the
  // schematic exit, while the native game owns actual 3-D wheel contact.
  const branchRoute=routeFor(),pt=railPoint(s.position,branchRoute);
  const p1=railPoint(Math.max(0,s.position-.016),branchRoute),p2=railPoint(Math.min(7,s.position+.016),branchRoute);
  const yaw=Math.atan2(p2[1]-p1[1],p2[0]-p1[0])*180/Math.PI;
  const wheel=box(-18,8,10,9,4,'dark')+box(8,8,10,9,4,'dark');
  const tub=box(-24,2,48,22,11,'iron')+rect(-18,-17,36,9,'#465c66')+rect(-21,-20,42,4,'#dce9e9');
  const load=s.cart==='cargo'?box(-12,-4,27,16,7,'wood')+rect(-1,-12,4,6,'#e7bc6a'):box(-8,-14,16,19,6,'green')+box(-9,-32,18,15,6,'wood')+rect(s.heading<0?-8:4,-27,3,3,'#604a38');
  out+='<g transform="translate('+pt[0]+' '+pt[1]+') rotate('+yaw+')">'+wheel+tub+load+'</g>';
  find('.stage').innerHTML=svg(out,310);
 }
 function drawRail(){
  railStage();
  val('speed',Math.abs(s.velocity).toFixed(1)+' blocks/s');
  val('route',s.actualTurn?'Turn':'Straight');
  meter('detector',detector()?15:0);val('lamp',s.lamp?(detector()?'On':'On · off delay'):'Off');val('booster',s.powered?'Both powered':'Unpowered');
  val('cart',s.cart==='cargo'?'Storage · no rider':'Passenger · riding');
  val('cargo',s.cart==='cargo'?(s.cargo?'16 ingots · 1/27 slots':'Empty · 0/27 slots'):'—');
  status((s.running?'Running · ':'Paused · ')+(switchOccupied()&&s.actualTurn!==s.turn?'Points occupied · change deferred':s.note));
  for(const k of ['powered','turn','incline','gap','effort','cargo'])input(k).checked=!!s[k];
  input('cart').value=s.cart;
  input('effort').disabled=s.cart==='cargo';
  input('cargo').disabled=s.cart!=='cargo'||s.started;
  input('cart').disabled=s.started;
  input('incline').disabled=s.started;
  input('gap').disabled=s.position>=6;
  act('run').textContent=s.running?'Pause journey':'Start journey';
  act('run').setAttribute('aria-pressed',String(s.running));
  act('step').disabled=s.running;
  act('reverse').textContent=s.cart==='cargo'?'Reverse stopped cart':'Reverse movement input';
  act('reverse').disabled=s.running||Math.abs(s.velocity)>.00001;
 }
 /* -------- Hopper model --------
    Native transfer order is push first, then pull or pick up one item.
    Iron stacks can hold 64; 5 slots and 27 chest slots respectively. */
 const STACK=64,CHEST=27*STACK;
 function hopperInitial(){
  return {source:'furnace',stock:16,hopper:Array(5).fill(0),chest:0,lock:false,passes:0,pushed:0,running:false,last:'Ready · furnace output prepared'};
 }
 const hopperCount=()=>s.hopper.reduce((a,b)=>a+b,0);
 function hopperStep(){
  s.passes++;
  if(s.lock){s.last='Powered · transfer locked';return;}
  let pushed=false,pulled=false;
  const first=s.hopper.findIndex(n=>n>0);
  if(first>=0&&s.chest<CHEST){s.hopper[first]--;s.chest++;s.pushed++;pushed=true;}
  let room=s.hopper.findIndex(n=>n>0&&n<STACK);if(room<0)room=s.hopper.findIndex(n=>n===0);
  if(s.stock>0&&room>=0){s.hopper[room]++;s.stock--;pulled=true;}
  s.last=pushed&&pulled?'Pushed one · pulled one':pushed?'Pushed one item':pulled?'Pulled one item':s.chest===CHEST&&(s.stock>0||hopperCount()>0)?'Chest full · retained upstream':'No items ready';
  if(s.chest===CHEST&&hopperCount()===5*STACK&&s.stock>0)s.last='Both containers full · source output retained';
 }
 function ingot(){
  return '<svg viewBox="0 0 34 32" aria-hidden="true">'+
   '<path d="M4 19L12 8h17l3 10-8 7H4Z" fill="#91a8b2" stroke="#40545f" stroke-width="1.5"/>'+
   '<path d="M4 19l8-11h17l-9 11Z" fill="#d7e3e7"/><path d="M20 19l9-11 3 10-8 7-4-6Z" fill="#78939f"/>'+
   '</svg>';
 }
 function hopperStage(){
  let out=rect(23,95,540,227,'#1a2c25','rx="12" stroke="#40594c"');
  const x=286;
  if(s.source==='furnace'){
   const furnace=box(-33,0,66,54,16,'stone')+rect(-24,-44,48,36,'#26363b')+rect(-14,-37,28,22,'#5f6151')+rect(-12,-12,24,6,s.stock?'#f4ca83':'#435248');
   out+=group(x,88,furnace);
  }else{
   for(let i=0;i<Math.min(3,s.stock);i++)out+=box(264+i*15,70-i%2*4,22,10,6,'iron');
   if(!s.stock)out+=label(x,66,'None','#99b1a2',13);
  }
  const iron='#b0c6cf',shadow='#435b68';
  const inlet='<path d="M-44 -48h68l17 -17h-68Z" fill="#78919b" stroke="#d3e0e3" stroke-width="2"/><path d="M-34 -50h54l9 -10h-54Z" fill="#243a40"/>';
  const funnel='<path d="M-44 -48H24V-38L8 -17H-7L-44 -38Z" fill="'+iron+'" stroke="#3c525b"/><path d="M24 -48l17 -17v10L25 -31 8 -17V-38Z" fill="'+shadow+'"/>';
  const spout=box(-7,3,16,19,6,'dark');
  out+=group(x,185,inlet+funnel+spout);
  const chest=box(-43,0,84,46,18,'wood')+box(-46,-42,90,11,20,'wood')+rect(-5,-38,10,17,'#e7bc6a')+rect(-42,-37,82,4,'#6d492b')+rect(-42,-12,82,4,'#885629');
  out+=group(x,300,chest);
  const canPush=!s.lock&&hopperCount()>0&&s.chest<CHEST;
  const canPull=!s.lock&&s.stock>0&&(hopperCount()<5*STACK||canPush);
  const flowColor=can=>s.lock?'#e58974':can?'#c9f172':'#61776c';
  out+=line(x,90,x,116,flowColor(canPull),4,'stroke-linecap="round" stroke-dasharray="5 5"')+line(x,190,x,236,flowColor(canPush),4,'stroke-linecap="round" stroke-dasharray="5 5"');
  const arrow=(xx,yy)=>'<path d="M'+(xx-5)+' '+yy+'l5 8 5 -8Z" fill="#c9f172"/>';
  if(canPull)out+=arrow(x,109);if(canPush)out+=arrow(x,224);
  const powered=s.lock?'#ffe194':'#50635b';
  out+=line(106,164,267,164,powered,4)+group(106,164,box(-15,0,30,8,7,'stone')+
   '<g transform="rotate('+(s.lock?24:-24)+' 0 -11)">'+box(-4,-9,8,27,4,'wood')+box(-7,-34,14,8,5,s.lock?'gold':'copper')+'</g>');
  out+=label(109,191,s.lock?'Power 15':'Power 0','#edca80',14);
  // Readouts in the schematic, repeated as accessible textual values below.
  out+=label(442,52,s.source==='furnace'?'Furnace output':'Loose drops')+label(442,73,s.stock+' ingots','#efcc82',16);
  out+=label(442,149,s.lock?'Hopper locked':'Hopper ready')+label(442,171,hopperCount()+' / 320','#efcc82',16);
  out+=label(442,268,s.chest===CHEST?'Chest full':'Chest storage')+label(442,290,s.chest+' / '+CHEST,'#efcc82',16);
  find('.stage').innerHTML=svg(out,336);
 }
 function drawHopper(){
  hopperStage();status((s.running?'Running · ':'Paused · ')+ (s.lock?'Powered · transfer locked':s.last));
  val('source',s.stock+' ingots');val('hopper',hopperCount()+' / 320');val('chest',s.chest+' / '+CHEST);
  val('lock',s.lock?'15 · locked':'0 · ready');val('passes',s.passes);val('push',s.pushed);meter('comparator',hopperCount()===0?0:1+Math.floor(14*hopperCount()/(5*STACK)));
  find('.slot-row').innerHTML=s.hopper.map((n,i)=>'<div class="slot" role="img" aria-label="Slot '+(i+1)+': '+n+' of 64 ingots">'+
   (n?ingot():'<svg viewBox="0 0 34 32" aria-hidden="true"><rect x="9" y="12" width="16" height="8" rx="1" fill="#273b32"/></svg>')+
   '<span class="slot-amount" data-full="'+(n===STACK)+'">'+n+' / 64</span></div>').join('');
  input('source').value=s.source;input('lock').checked=s.lock;
  act('run').textContent=s.running?'Pause simulation':'Start simulation';act('run').setAttribute('aria-pressed',String(s.running));
  act('step').disabled=s.running;act('fill').disabled=s.chest===CHEST;act('free').disabled=s.chest===0;
  act('stock').disabled=s.stock>=STACK;
 }
 function draw(){if(hopper)drawHopper();else drawRail();}
 function tick(){if(!row.open||document.hidden){stop();return;}if(hopper)hopperStep();else railStep();draw();}
 function reset(){stop();s=hopper?hopperInitial():railInitial();draw();}
 act('reset').onclick=reset;
 act('run').onclick=()=>{s.running=!s.running;if(s.running&&!hopper&&Math.abs(s.velocity)<.00001)s.started=false;draw();timerPolicy();};
 act('step').onclick=()=>{if(!s.running)tick();};
 if(hopper){
  act('fill').onclick=()=>{s.chest=CHEST;s.last='Chest filled · test backpressure';draw();};
  act('free').onclick=()=>{s.chest=Math.max(0,s.chest-16);s.last='Space freed · transfer can resume';draw();};
  act('jam').onclick=()=>{s.chest=CHEST;s.hopper=Array(5).fill(STACK);s.stock=16;s.last='Prepared backlog · all downstream slots full';draw();};
  act('stock').onclick=()=>{s.stock=Math.min(STACK,s.stock+16);s.last='Added prepared source items';draw();};
 }else{
  act('reverse').onclick=()=>{if(!s.running&&Math.abs(s.velocity)<.00001){s.facing*=-1;s.heading=s.facing;s.started=false;s.note=s.cart==='cargo'?'Reversed facing · start journey':'Movement input reversed · start journey';draw();}};
 }
 all(el,'[data-key]').forEach(node=>{
  node.onchange=()=>{
   if(node.disabled)return;
   s[node.dataset.key]=node.type==='checkbox'?node.checked:node.value;
   if(!hopper&&node.dataset.key==='cart'){s.cargo=s.cart==='cargo';}
   // Requested switch polarity is sampled at the next mechanism tick.
   draw();timerPolicy();
  };
 });
 document.addEventListener('visibilitychange',timerPolicy);
 window.addEventListener('pagehide',stop);
 reset();
 return {reset,life};
}
for(const row of all(document,'.guide-main [data-transport]')){
 let demo;
 function show(){
  if(row.open){
   if(demo)demo.reset();else demo=mount(row,row.dataset.transport);
  }else demo?.life();
 }
 function reveal(){if(location.hash==='#'+row.id&&!row.open){row.open=true;row.scrollIntoView({block:'start'});}}
 row.addEventListener('toggle',show);window.addEventListener('hashchange',reveal);
 if(row.open)show();reveal();
}
})();
