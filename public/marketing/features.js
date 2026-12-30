
;(()=>{
  const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s))
  const clicks=(q,cb)=>all(q).forEach(b=>b.addEventListener('click',()=>cb(b)))
  clicks('[data-instruction]',b=>$('#'+b.dataset.instruction).showModal())
  clicks('[data-guide-close]',b=>b.closest('dialog').close())
  all('.guide').forEach(d=>d.onclick=e=>{
    if(e.target!==d)return
    const r=d.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
  })
  const reel=$('.reel')
  if(reel){
    const slides=all('.slide'),bar=$('.trail i')
    const render=()=>{
      const {clientWidth:w,scrollWidth:width,scrollLeft:x}=reel
      $('[data-shift="-1"]').disabled=x<3
      $('[data-shift="1"]').disabled=x>width-w-3
      bar.style.width=w/width*100+'%'
      bar.style.transform='translateX('+x/w*100+'%)'
      slides.forEach(e=>{
        const p=(e.getBoundingClientRect().left+e.offsetWidth/2-w/2)/w
        e.style.setProperty('--yaw',Math.max(-12,Math.min(12,p*30))+'deg')
      })
    }
    const reduced=()=>document.documentElement.hasAttribute('data-paused')
    const gap=()=>slides[1].offsetLeft-slides[0].offsetLeft
    clicks('[data-shift]',b=>reel.scrollBy({left:Number(b.dataset.shift)*gap(),behavior:reduced()?'instant':'smooth'}))
    reel.onscroll=render
    new ResizeObserver(render).observe(reel)
    render()
  }
  const guide=$('#assetGuide')
  if(guide){
    let ticker
    function direction(which){
      const sell=which==='sell'
      all('[data-direction]').forEach(b=>b.setAttribute('aria-pressed',which===b.dataset.direction))
      const steps=sell?['Choose a verified bank account for your payout.',`Select ${ticker} and match the network to your sending wallet.`,`Follow the address and any extra instructions shown for this transfer. Track the payout in Activity.`]:[`Choose a wallet that can receive ${ticker} on the selected network.`,`In Buy crypto, check your ${ticker} destination and pay-in currency.`,`Use the bank details shown for your account and track the transfer in Activity.`]
      $('#assetSteps').innerHTML=steps.map(s=>`<li>${s}</li>`).join('')
      $('#walkthrough').href='/solutions?way='+which+'#how'
      $('#walkthrough').textContent=sell?'Explore the sell guide':'Explore the buy guide'
    }
    clicks('[data-asset]',b=>{
      ticker=b.dataset.asset.toUpperCase()
      $('#ticker').textContent=ticker
      $('#assetName').textContent=b.textContent
      $('.assetHeading img').src='/marketing/assets/'+b.dataset.asset+'.svg'
      direction('buy')
      guide.showModal()
    })
    clicks('[data-direction]',b=>direction(b.dataset.direction))
  }
})()

