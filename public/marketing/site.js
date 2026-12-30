
(()=>{
'use strict'
const $=(q,p=document)=>p.querySelector(q), all=(q,p=document)=>Array.from(p.querySelectorAll(q))
const root=document.documentElement, head=$('header'), burger=$('.burger'), modal=$('#download')
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const pause=$('.motion')
let paused=false
try{paused=localStorage.getItem('stopMotion')==='1'}catch{}
function applyMotion(){
  root.toggleAttribute('data-paused',paused||reduce.matches)
  pause.hidden=reduce.matches
  $('span',pause).textContent=paused?'Resume motion':'Pause motion'
  $('path',pause).setAttribute('d',paused?'m8 5 11 7-11 7z':'M8 5v14m8-14v14')
}
applyMotion()
pause.onclick=()=>{paused=!paused;applyMotion();try{localStorage.setItem('stopMotion',paused?'1':'0')}catch{} requestFrame()}
reduce.addEventListener('change',()=>{applyMotion();requestFrame()})
function menu(open){head.classList.toggle('open',open);burger.setAttribute('aria-expanded',open)}
burger.onclick=()=>menu(!head.classList.contains('open'))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&head.classList.contains('open')){menu(false);burger.focus()}})
document.addEventListener('click',e=>{if(!head.contains(e.target)||e.target.closest('a'))menu(false)})
head.onfocusout=e=>{if(e.relatedTarget&&!head.contains(e.relatedTarget))menu(false)}
const activate=(q,button)=>all(q).forEach(el=>el.setAttribute('aria-pressed',el===button))
const iosLink=$('#goApp').href,webLink=$('.badges a:last-child').href
function device(b){
  activate('[data-device]',b)
  const web=b.dataset.device==='web'
  $('#qr').src=web?'/api/marketing/qr':'/marketing/assets/qr-ios.svg'
  $('#qr').alt=web?'Scan to open StrivePay on the web':'Scan to open the StrivePay App Store listing'
  $('#qrText').textContent=web?'Use StrivePay in your browser on Android or desktop. You can add it to your home screen from the browser menu.':'Scan with your iPhone or open the App Store below. Features vary by version and region.'
  $('#goApp').textContent=web?'Open web app':'Open App Store'
  $('#goApp').href=web?webLink:iosLink
}
all('[data-download]').forEach(b=>b.onclick=()=>{menu(false);device($(/Android/i.test(navigator.userAgent)?'[data-device=web]':'[data-device=ios]'));modal.showModal()})
all('[data-device]').forEach(b=>b.onclick=()=>device(b))
$('[data-dismiss]').onclick=()=>modal.close()
modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}}
if($('.calc')){
  let buy=true
  const amount=$('#amount'), note=$('#quoteNote'), copy=note.textContent
  const presets=all('[data-amount]')
  presets.forEach(b=>b.onclick=()=>{amount.value=b.dataset.amount;calculate()})
  function calculate(){
    const raw=amount.value.trim().replace(',','.'), valid=/^\d{1,7}(\.\d{0,2})?$/.test(raw)&&Number(raw)>0
    presets.forEach(b=>{
      const n=Number(b.dataset.amount)
      b.textContent=buy?'€'+n.toLocaleString('en-US'):n.toLocaleString('en-US')+' USDT'
      b.setAttribute('aria-pressed',valid&&n===Number(raw))
    })
    const cents=Math.round(Number(raw)*100), fee=Math.round(cents*3/100), net=cents-fee
    const fmt=cents=>(cents/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
    $('#receive').textContent=valid?fmt(Math.round(buy?net*116/100:net*100/116)):'—'
    $('#fee').textContent=valid?fmt(fee)+(buy?' EUR':' USDT'):'—'
    note.textContent=valid?copy:'Enter an amount from 0.01 to 9,999,999.99 with up to two decimal places.'
    amount.setAttribute('aria-invalid',String(!valid))
    amount.classList.toggle('long',raw.length>7)
    $('#receive').classList.toggle('long',$('#receive').textContent.length>8)
  }
  function swap(b){
    activate('[data-side]',b)
    buy=b.dataset.side==='buy'
    $('#sendLabel').textContent=buy?'You send':'You sell'
    const eur='<img src="/marketing/assets/eu.svg" alt="">EUR',usdt='<img src="/marketing/assets/usdt.svg" alt="">USDT'
    $('#sendCode').innerHTML=buy?eur:usdt
    $('#getCode').innerHTML=buy?usdt:eur
    $('#rate').textContent=buy?'1 EUR = 1.16 USDT':'1 USDT ≈ 0.8621 EUR'
    calculate()
  }
  all('[data-side]').forEach(b=>b.onclick=()=>swap(b))
  $('.flip').onclick=()=>swap($('[data-side][aria-pressed=false]'))
  amount.oninput=calculate;calculate()
}
let way='buy', step=-1, chosen=false, stage=$('.stage')
function scene(s){
  step=s
  const flow=$(`[data-flow=${way}]`)
  activate('.step',all('.step',flow)[s])
  all('.screenPanel').forEach(el=>el.classList.toggle('shown',el.dataset.scene===way+s))
  if(!root.hasAttribute('data-paused'))$('.device').animate([{scale:'1'},{scale:'.965'},{scale:'1'}],{duration:450})
}
function pickWay(b){
  chosen=true;way=b.dataset.way
  stage.closest('.sceneRail').classList.add('manual')
  activate('[data-way]',b)
  all('[data-flow]').forEach(el=>el.hidden=el.dataset.flow!==way)
  scene(0)
}
all('[data-way]').forEach(b=>b.onclick=()=>pickWay(b))
all('[data-tour]').forEach(link=>link.addEventListener('click',()=>{
  pickWay($('[data-way="'+link.dataset.tour+'"]'))
}))
all('[data-step]').forEach(b=>b.onclick=()=>{
  chosen=true;scene(+b.dataset.step)
  if(innerWidth<780 && stage.getBoundingClientRect().top<70)
    stage.scrollIntoView({block:'start',behavior:root.hasAttribute('data-paused')?'instant':'smooth'})
})
let busy=false
const art=$('.art'), heroText=$('.heroText'), coins=all('.coins'), device3=$('.device')
if(art && matchMedia('(hover:hover) and (pointer:fine)').matches){
  const hero = $('.hero')
  hero.addEventListener('pointermove',event=>{
    if(root.hasAttribute('data-paused'))return
    const rect=hero.getBoundingClientRect()
    const offset=(event.clientX-rect.left)/rect.width-.5
    art.style.setProperty('--pan',offset*10+'deg')
    art.style.setProperty('--pitch',(.5-(event.clientY-rect.top)/rect.height)*7+'deg')
  },{passive:true})
  hero.addEventListener('pointerleave',()=>{
    art.style.removeProperty('--pan')
    art.style.removeProperty('--pitch')
  })
}
const clamp=v=>Math.max(0,Math.min(v,1))
function scrollFrame(){
  busy=false;head.classList.toggle('stuck',scrollY>12)
  const moving=!root.hasAttribute('data-paused')
  if(art){
    const y=moving?Math.min(scrollY,1050):0
    $('.sweep').style.transform='scaleY('+(1+Math.min(y/1500,.28))+')'
    heroText.style.transform=`translateY(${y*.055}px)`
    art.style.transform=`translateY(${y*.17}px)`
    coins.forEach((el,i)=>el.style.transform=`translateY(${y*[-.32,-.47,-.23][i]}px)`)
  }
  if(stage){
    const r=stage.getBoundingClientRect()
    if(r.bottom>=0&&r.top<=innerHeight){
      const rail=$('.sceneRail').getBoundingClientRect()
      const sticky=rail.height-r.height>160 && innerHeight>=800 && innerWidth>=970
      const p=sticky?clamp((parseFloat(getComputedStyle(stage.parentElement).top)-rail.top)/(rail.height-r.height)):clamp((innerHeight*.54-r.top)/(r.height*.82))
      if(moving)device3.style.transform=`rotateY(${-25+p*45}deg) rotateX(${12-p*18}deg) rotateZ(${7-p*13}deg)`
      else device3.style.transform='rotateZ(-3deg)'
      const next=moving?Math.min(2,Math.floor(p*3)):0
      if(!chosen&&step!==next)scene(next)
    }
  }
  all('[data-tilt]').forEach(el=>{
    const r=el.getBoundingClientRect(),p=clamp((innerHeight-r.top)/(innerHeight+r.height))
    el.style.transform=moving?`perspective(1200px) rotateY(${10-18*p}deg) rotateX(${12-18*p}deg) translateY(${20-40*p}px)`:'none'
  })
}
function requestFrame(){if(!busy){busy=true;requestAnimationFrame(scrollFrame)}}
window.addEventListener('scroll',requestFrame,{passive:true})
window.addEventListener('resize',requestFrame)
scrollFrame()
})()


;(()=>{
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
const params=new URLSearchParams(location.search)
if(params.get('way')==='sell')$('[data-way=sell]')?.click()
all('[data-case]').forEach((b,i)=>b.onclick=()=>{
  all('[data-case]').forEach(o=>o.setAttribute('aria-pressed',o===b))
  all('[data-pane]').forEach((p,j)=>p.hidden=j!==i)
  window.dispatchEvent(new Event('resize'))
})
const form=$('.contactForm')
if(form){
  if(params.get('topic')==='business')$('#topic').value='business'
  form.addEventListener('input',()=>{$('#sendInfo').textContent='Review and send in your email app.'})
  form.onsubmit=e=>{
    e.preventDefault()
    const info=$('#sendInfo'),values=new FormData(form),name=values.get('name').trim(),msg=values.get('message').trim()
    if(!name||!msg){info.textContent='Please enter your name and a message.';return}
    const target=values.get('topic')==='privacy'?'privacy@strivepay.io':'hello@strivepay.app'
    const subject=$('#topic').selectedOptions[0].textContent
    const href=`mailto:${target}?subject=${encodeURIComponent('StrivePay | '+subject)}&body=${encodeURIComponent(msg+'\n\n'+name)}`
    info.textContent=`Send the draft in your email app. If it didn’t open, email ${target} directly.`
    location.href=href
  }
}
})()

