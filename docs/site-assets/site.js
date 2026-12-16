const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
$('.menu').onclick=e=>e.target.setAttribute('aria-expanded',$('nav').classList.toggle('open'))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('nav').classList.contains('open'))$('.menu').click()})
let slide=0
all('.controls button').forEach((b,i)=>b.onclick=()=>{
 slide=(slide+(i?1:-1)+slides.length)%slides.length
 const id=slides[slide],img=$('.scene')
 img.src='site-assets/'+id+'.webp'
 img.alt=$('.controls span').textContent=photos[id]
 $('.controls strong').textContent=String(slide+1).padStart(2,'0')
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches)img.animate([{opacity:.5},{opacity:1}],400)
})
const shots=all('.photo'),box=$('dialog')
all('.filters button').forEach(b=>b.onclick=()=>{
 all('.filters button').forEach(x=>x.setAttribute('aria-pressed',x===b))
 shots.forEach(x=>x.hidden=b.textContent!=='All'&&x.dataset.group!==b.textContent)
})
if(box){
 let active
 function show(b){
 active=b
 const id=b.dataset.id
 $('dialog img').src='site-assets/'+id+'.webp'
 $('dialog img').alt=$('dialog span').textContent=photos[id]
 }
 function move(d){const list=shots.filter(x=>!x.hidden);show(list[(list.indexOf(active)+d+list.length)%list.length])}
 shots.forEach(b=>b.onclick=()=>{show(b);box.showModal()})
 $('.close').onclick=()=>box.close()
 all('dialog div button').forEach((b,i)=>b.onclick=()=>move(i?1:-1))
 box.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key))move(e.key==='ArrowRight'?1:-1)}
}
if($('.circuit'))$('.circuit button').onclick=({target:b})=>{
 const on=b.getAttribute('aria-pressed')==='false'
 b.setAttribute('aria-pressed',on)
 b.textContent=on?'Handle on':'Handle off'
 $('output').textContent=on?'15 ━ 14 ━ 13':'0 ━ 0 ━ 0'
 $('.circuit b').textContent=on?'Lamp on':'Lamp off'
}
