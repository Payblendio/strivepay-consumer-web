
(async()=>{
  const $=(q,p=document)=>p.querySelector(q), all=(q,p=document)=>Array.from(p.querySelectorAll(q))
  const main=$('.atlas'),dlg=$('#finder'),launch=$('.choose'),pin=$('.pinLabel'),data=JSON.parse($('#market-data').textContent)
  const button=$('#startHere'),startLink=button.href
  let items,local
  try{
    ;[items,local]=await Promise.all(['countries','local-currency'].map(async name=>(await fetch('/marketing/assets/'+name+'.json')).json()))
  }catch{
    $('.prompt').textContent='The directory could not load. Check country options in the sign-up form.'
    launch.hidden=true;$('.worldFrame').hidden=true
    all('.catalog,.atlasSwitch,#allCountries').forEach(e=>e.hidden=true)
    return
  }
  const countries=Object.fromEntries(items.map(c=>[c.code,c]))
  const currency={NGN:['ng','Nigerian naira'],USD:['us','US dollar'],EUR:['eu','Euro'],GBP:['gb','British pound']}
  const alias={GB:'UK Britain England Wales Scotland Northern Ireland',US:'USA America',AE:'UAE Dubai',CI:'Ivory Coast',NL:'Holland',KR:'South Korea',CZ:'Czech Republic',TR:'Turkey',TW:'Taiwan',HK:'Hong Kong',CD:'DRC Congo Kinshasa',CG:'Congo Brazzaville',CN:'China',VA:'Vatican',MM:'Burma',SZ:'Swaziland',CV:'Cape Verde',VN:'Vietnam',TL:'East Timor',RU:'Russia',PS:'Palestine',PN:'Pitcairn Islands'}
  const normalize=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[.,’'()]/g,'').trim()
  const moneyNames=new Intl.DisplayNames('en',{type:'currency'})
  const localInfo=code=>local[code].length?'Local '+(local[code].length===1?'currency':'currencies')+' · '+local[code].join(' / '):''
  const transfers=code=>data.funding[code]||[]
  const url=new URL(location.href)
  let mode=url.searchParams.get('account')==='business'?'business':'personal'
  const init=(url.searchParams.get('country')||'').toUpperCase()
  let country=countries[init]?init:'NG',globe
  const listed=code=>data[mode].includes(code)
  const label=s=>s[0].toUpperCase()+s.slice(1)
  const flag=code=>'/marketing/assets/flags/'+code+'.svg'
  const lookups=new Map(items.map(c=>[c.code,normalize([c.name,c.code,alias[c.code]||'',...local[c.code].map(t=>t+' '+moneyNames.of(t)),...transfers(c.code).map(t=>t+' '+currency[t][1])].join(' '))]))
  items.sort((a,b)=>a.name.localeCompare(b.name,'en'))
  const updateQuery=()=>{
    const dest=new URL(location.href)
    dest.searchParams.set('country',country)
    dest.searchParams.set('account',mode)
    dest.hash='coverage'
    history.replaceState(null,'',dest)
  }
  function show(code,focus=true,sync=true){
    country=code
    const c=countries[code],pay=transfers(code),ok=listed(code)
    for(const p of [launch,pin])$('.flag',p).src=flag(code)
    $('strong',launch).textContent=$('b',pin).textContent=c.name
    $('small',pin).textContent=localInfo(code)
    $('small',pin).hidden=!local[code].length
    launch.setAttribute('aria-description',localInfo(code))
    $('small',launch).textContent=mode==='business'?'Country of incorporation':'Country of residence'
    $('.lookupStatus').classList.toggle('shortStatus',!pay.length||!ok)
    $('.state b').textContent=ok?`${label(mode)} sign-up available`:`${label(mode)} sign-up not listed`
    $('.state').classList.toggle('off',!ok)
    $('.funds').hidden=!ok||!pay.length
    $('.funds').innerHTML=ok&&pay.length?`<span>Bank funding</span>${pay.map(t=>`<span title="${currency[t][1]}"><img src="/marketing/assets/${currency[t][0]}.svg" alt="">${t}</span>`).join('')}`:''
    $('.fine').textContent=!ok?'This country is missing from the sign-up list. Contact us to check availability.':pay.length?'Verify your account to confirm funding options. Payouts depend on your receiving bank account.':'Check your dashboard after verification for available bank currencies, networks and payout options.'
    button.href=ok?startLink:mode==='business'?'/contact?topic=business':'/contact'
    button.textContent=ok?'Get started':'Contact us'
    all('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.mode===mode))
    if(!$('.directory'))$('#allCountries').href=`/coverage/?country=${code}&account=${mode}#directory`
    all('[data-place]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.place===code)))
    if(sync)updateQuery()
    if(focus)globe?.focus(code)
  }
  const scrollTo=e=>e.scrollIntoView({behavior:document.documentElement.hasAttribute('data-paused')?'instant':'smooth',block:'start'})
  function catalog(root){
    const field=$('input[type=search]',root),region=$('select',root),only=$('.listedOnly',root),results=$('.places',root)
    const pageView=root.dataset.catalog==='page',step=12
    let page=0,rows
    function refresh(reset=true){
      if(reset)page=0
      const s=normalize(field.value)
      rows=items.filter(c=>(!only.checked||listed(c.code))&&(!region.value||c.region===region.value)&&lookups.get(c.code).includes(s))
      const rank=c=>c.code.toLowerCase()===s?0:normalize(c.name).startsWith(s)?1:2
      if(s)rows.sort((a,b)=>rank(a)-rank(b))
      const choices=pageView?rows.slice(step*page,step*(page+1)):rows
      $('.match label span',root).textContent=`Listed for ${mode} sign-up`
      $('.matchCount',root).textContent=`${rows.length} ${rows.length===1?'result':'results'}`
      results.innerHTML=choices.map(({code,name,region})=>{
        const ok=listed(code),funds=transfers(code)
        return `<button data-place="${code}" aria-current="${code===country}"><img class="flag" src="${flag(code)}" loading="lazy" alt=""><span class="placeName">${name}<small>${region} · ${code}${pageView&&local[code].length?' · Local '+local[code].join(' / '):''}</small></span><span class="placeStatus ${ok?'':'off'}">${ok?'Listed':'Not listed'}${pageView&&ok?`<small>${funds.length?'Fund with '+funds.join(' · '):'Check in app'}</small>`:''}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" stroke="currentColor" fill="none" stroke-width="2"/></svg></button>`
      }).join('')||'<div class="noResult">No matches. Try a country name or clear the filters.<button class="under" data-clear>Clear filters</button></div>'
      results.scrollTop=0
      if(pageView){
        const total=Math.ceil(rows.length/step)
        $('.pages',root).hidden=total<2
        $('.pages span',root).textContent=`Page ${page+1} of ${total}`
        $('[data-prev]',root).disabled=page===0
        $('[data-next]',root).disabled=page>=total-1
      }
    }
    const clear=()=>{field.value=region.value='';only.checked=false;refresh()}
    field.oninput=region.onchange=only.onchange=()=>refresh()
    results.onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      if(b.hasAttribute('data-clear')){clear();field.focus();return}
      if(!pageView)dlg.close()
      show(b.dataset.place)
      launch.focus({preventScroll:true})
      if(pageView)scrollTo(main);else if(innerWidth<780)scrollTo(launch)
    }
    root.onkeydown=e=>{
      if(e.target===field&&e.key==='Enter'){e.preventDefault();$('[data-place]',root)?.click();return}
      if(e.target===region||!['ArrowDown','ArrowUp'].includes(e.key))return
      const nodes=all('[data-place]',root)
      if(!nodes.length)return
      const k=nodes.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)
      e.preventDefault()
      ;(k<0?field:nodes[Math.min(k,nodes.length-1)]).focus()
    }
    if(pageView){
      const turn=n=>{page+=n;refresh(false);scrollTo(root);$('[data-place]',root)?.focus({preventScroll:true})}
      $('[data-prev]',root).onclick=()=>turn(-1)
      $('[data-next]',root).onclick=()=>turn(1)
      refresh()
    }else{
      launch.onclick=()=>{clear();dlg.showModal();field.focus({preventScroll:true})}
      $('[data-close]',dlg).onclick=()=>dlg.close()
      dlg.onclick=e=>{if(e.target===dlg){const b=dlg.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dlg.close()}}
    }
    return ()=>{if(pageView||dlg.open)refresh()}
  }
  const lists=all('[data-catalog]').map(catalog)
  all('[data-mode]').forEach(b=>b.onclick=()=>{
    mode=b.dataset.mode
    show(country,false,false)
    lists.forEach(render=>render())
    const u=new URL(location.href)
    u.searchParams.set('account',mode)
    u.hash=b.closest('.directory')?'directory':'coverage'
    history.replaceState(null,'',u)
  })
  show(country,false,false)
  if(window.makeAtlas){
    const hint=document.createElement('span')
    hint.className='countryHint'
    hint.hidden=true
    hint.setAttribute('aria-hidden','true')
    $('.world').append(hint)
    globe=window.makeAtlas($('[data-world]'),items,{
      select:code=>show(code,false),
      hover:(code,x,y)=>{
        hint.hidden=!code
        if(!code)return
        hint.textContent=countries[code].name+(local[code].length?' · '+local[code].join(' / '):'')
        hint.style.left=Math.min(79,Math.max(21,x))+'%'
        hint.style.top=y+'%'
      },
      pin:(x,y,visible)=>{pin.hidden=!visible||Math.hypot(x-50,y-50)>47||y<11;pin.style.left=Math.max(16,Math.min(84,x))+'%';pin.style.top=y+'%'}
    })
    globe.focus(country)
    all('[data-zoom]').forEach(b=>b.onclick=()=>b.dataset.zoom==='reset'?globe.reset():globe.zoom(b.dataset.zoom==='in'?1.4:1/1.4))
  }else $('.worldFrame').hidden=true
})()

