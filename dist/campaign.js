(() => {
  const hero=document.querySelector('.editorial');
  const slides=[
    ['Everyday Essentials','BUILT FOR THE','EVERYDAY.','Bahu jatuh, katun tebal, dan celana longgar untuk ritme kota sehari-hari.','campaign-everyday.webp','Dua model dalam kaus oversized dan hoodie di lorong beton.'],
    ['Urban Utility','FUNCTION','MEETS FORM.','Saku lapang, lapisan teknis, dan potongan utilitarian untuk hari yang terus bergerak.','hero.webp','Dua model memakai jaket utility olive dan celana gelap di depan bangunan beton.'],
    ['Modern Minimalist','LESS, BUT','BETTER.','Rajut bertekstur dan celana berpotongan rapi dalam palet netral.','campaign-minimal.webp','Dua model memakai rajut bernuansa netral dan wide trousers di depan dinding berwarna tanah.']
  ];
  let index=0, start=null, timer=null, paused=false;
  const intervalMs=3500;
  const photo=hero.querySelector('.campaign-photo');
  const dots=$('campaign-dots');
  for (const [i,slide] of slides.entries()) {
    const button=document.createElement('button');
    button.type='button';button.dataset.slide=i;
    button.setAttribute('aria-label',slide[0]);dots.append(button);
  }
  function stopAuto() {
    clearTimeout(timer);
    timer=null;
  }
  function scheduleAuto() {
    stopAuto();
    if (paused || document.hidden) return;
    timer=setTimeout(()=>show(index+1),intervalMs);
  }
  function show(next) {
    index=(next+slides.length)%slides.length;
    const [collection,line,mark,copy,image,alt]=slides[index];
    photo.src='assets/'+image;photo.alt=alt;
    $('campaign-series').textContent='0'+(index+1)+' / '+collection.toUpperCase();
    $('campaign-line').textContent=line;$('campaign-mark').textContent=mark;
    $('campaign-copy').textContent=copy;$('campaign-shop').textContent='Shop '+collection;
    [...dots.children].forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===index)));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) photo.animate([{opacity:.55},{opacity:1}],{duration:300});
    scheduleAuto();
  }
  hero.addEventListener('pointerenter',()=>{paused=true;stopAuto();});
  hero.addEventListener('pointerleave',()=>{paused=false;scheduleAuto();});
  hero.addEventListener('focusin',()=>{paused=true;stopAuto();});
  hero.addEventListener('focusout',event=>{
    if (hero.contains(event.relatedTarget)) return;
    paused=false;scheduleAuto();
  });
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) stopAuto();
    else scheduleAuto();
  });
  hero.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if (button?.dataset.step) show(index+Number(button.dataset.step));
    if (button?.hasAttribute('data-slide')) show(Number(button.dataset.slide));
  });
  hero.addEventListener('keydown',event=>{
    if (!['ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();show(index+(event.key==='ArrowRight'?1:-1));
  });
  hero.addEventListener('touchstart',event=>{start=event.touches[0];},{passive:true});
  hero.addEventListener('touchend',event=>{
    if (!start) return;
    const end=event.changedTouches[0],dx=end.clientX-start.clientX;
    if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(end.clientY-start.clientY)*1.3) show(index+(dx<0?1:-1));
    start=null;
  },{passive:true});
  $('campaign-shop').addEventListener('click',()=>{resetFilters();$('collection-filter').value=slides[index][0];renderProducts()});
  show(0);
})();
