// Public Apps Script deployment used by the existing GitHub Pages site.
window.VELLUM_CONFIG = Object.freeze({
  formEndpoint: 'https://script.google.com/macros/s/AKfycby4ib1p-F5Ng2kVcmRS1TO_LeM-Kk14j9wC0aiQJBt21xcth2hwOCdfIUZhO-5xEdd5GQ/exec'
});

/* Stable option values allow families to switch languages mid-enquiry. */
(() => {
  const fa = document.documentElement.lang === 'fa';
  const n = num => num.toLocaleString(fa ? 'fa-IR' : 'en-US');
  const choice = (en, pe) => fa ? pe : en;
  function grades(level) {
    if (['elementary','middle','high'].includes(level)) {
      const first = level === 'elementary' ? 1 : level === 'middle' ? 6 : fa ? 7 : 9;
      const last = level === 'elementary' ? 6 : level === 'middle' ? 8 : 12;
      return Array.from({length:last-first+1}, (_,i) =>
        ['grade-'+(first+i),choice('Grade ','پایهٔ ')+n(first+i)]);
    }
    if (level === 'grad') return [['masters',choice('Master’s','کارشناسی ارشد')],['doctoral',choice('Doctorate','دکتری')],['postgrad-other',choice('Other graduate programme','سایر دوره‌های تحصیلات تکمیلی')]];
    if (level === 'undergrad' || level === 'college') return [1,2,3,4,5,6].map(i=>['year-'+i,choice('Year ','سال ')+n(i)+(i===6?(fa?' و بالاتر':'+'):'')]);
    return [];
  }
  function sync(form, selected='') {
    const level = form.elements.education.value, grade = form.elements.grade;
    grade.replaceChildren(new Option(level ? choice('Select grade or year','انتخاب پایه یا سال') : choice('Choose education level first','ابتدا مقطع را انتخاب کنید'),''));
    for (const [value,label] of grades(level)) grade.add(new Option(label,value));
    grade.disabled = !level;
    if (Array.from(grade.options).some(option=>option.value===selected)) grade.value=selected;
  }
  function hydrate(form,draft) {
    if (!form.dataset.bound) {
      form.dataset.bound='yes';
      form.elements.education.addEventListener('change',()=>sync(form));
      form.elements.birthday.max=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tehran'}).format(new Date());
      sync(form);
    }
    if (!draft) return;
    let level=draft.education;
    const number=Number(String(draft.grade).replace('grade-',''));
    if (fa && level==='middle') level=number===6?'elementary':'high';
    if (!fa && level==='high' && number>=7 && number<=8) level='middle';
    form.elements.education.value=level || '';
    sync(form,draft.grade);
    for(const [key,value] of Object.entries(draft)) {
      if(['education','grade','website'].includes(key)) continue;
      const field=form.elements.namedItem(key);
      if (!field) continue;
      if (field.type==='checkbox') field.checked=value==='yes'; else field.value=value;
    }
  }
  window.VellumEducation={hydrate};
})();

(() => {
  'use strict';
  const main=document.querySelector('main'), home=document.getElementById('home-views');
  const dialog=document.getElementById('language-dialog'), dismiss=document.getElementById('dismiss-language');
  const lang=document.documentElement.lang, fa=lang==='fa', reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const video=document.getElementById('intro-film'), toggle=document.getElementById('film-toggle');
  const blocked=()=>reduced.matches||navigator.connection?.saveData||['slow-2g','2g'].includes(navigator.connection?.effectiveType);
  // Keep the first paint light: the poster is shown immediately and the
  // large film is fetched shortly after the interface becomes usable.
  video.setAttribute('preload','none');
  const journey=document.getElementById('journey'); let stageMotion=0; const pathMetrics=new WeakMap();
  if(!journey.querySelector('.journey-back')){
    const back=document.createElement('a');back.className='journey-back';back.href='#intro';back.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 12H5m6-6-6 6 6 6"/></svg>'+(fa?'بازگشت به ابتدا':'Back to the beginning');
    journey.querySelector('.journey').prepend(back);
  }
  const mast=document.querySelector('.mast'), menu=mast.querySelector('.menu-toggle'), nav=mast.querySelector('nav'), closeButton=nav.querySelector('.menu-close');
  const shade=document.createElement('button');shade.className='menu-shade';shade.type='button';shade.hidden=true;shade.tabIndex=-1;shade.setAttribute('aria-label',fa?'بستن منو':'Close menu');mast.append(shade);
  const desktopNav=matchMedia('(min-width: 1000px)');
  const closeMenu=(focus=false)=>{if(!mast.classList.contains('menu-open'))return;mast.classList.remove('menu-open');menu.setAttribute('aria-expanded','false');nav.inert=!desktopNav.matches;shade.hidden=true;main.inert=false;syncCarousels();if(focus&&!desktopNav.matches)menu.focus();};
  function syncNav(){closeMenu();nav.inert=!desktopNav.matches;}
  nav.inert=!desktopNav.matches;desktopNav.addEventListener('change',syncNav);
  menu.addEventListener('click',()=>{if(desktopNav.matches)return;if(mast.classList.contains('menu-open'))return closeMenu(true);mast.classList.add('menu-open');menu.setAttribute('aria-expanded','true');nav.inert=false;shade.hidden=false;main.inert=true;syncCarousels();closeButton.focus();});closeButton.addEventListener('click',()=>closeMenu(true));shade.addEventListener('click',()=>closeMenu(true));nav.addEventListener('click',e=>{if(e.target.closest('a'))closeMenu()});
  document.addEventListener('keydown',e=>{if(!mast.classList.contains('menu-open'))return;if(e.key==='Escape'){e.preventDefault();closeMenu(true);}if(e.key==='Tab'){const items=[...nav.querySelectorAll('button,a[href]')];if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0].focus();}}});
  new ResizeObserver(()=>document.documentElement.style.setProperty('--mast-height',mast.offsetHeight+'px')).observe(mast);
  const cache=new Map([['home',home]]);
  const aliases={method:'journey',approach:'journey',pathways:'journey',services:'journey',people:'founders',about:'founders',consultation:'consult',terms:'intro'};
  let view='', stage=0, bookingModule, chosen=false, switching=false, manualPause=false, animation;
  let filmReady=false;
  const read=k=>{try{return sessionStorage.getItem(k);}catch(_){return null;}};
  function write(k,v){try{if(v===null)sessionStorage.removeItem(k);else sessionStorage.setItem(k,v);}catch(_){}}
  function booking(){return bookingModule ||= import('./booking.js?v=20261205-bridge-r1').catch(err=>{bookingModule=null;throw err;});}
  function filmButton() {
    const label=video.paused?(fa?'پخش ویدئو':'Play film'):(fa?'توقف ویدئو':'Pause film');
    toggle.setAttribute('aria-label',label);toggle.title=label;
    toggle.dataset.playing=String(!video.paused);toggle.firstElementChild.textContent='';
  }
  const portraitMedia=window.vhPortraitMedia||matchMedia('(max-width:700px) and (orientation:portrait)');
  let sourceAttempt=0, attemptId=0;
  function updatePoster(){/* Responsive picture provides the poster without a duplicate video poster request. */}
  function sourceList(){return window.vhSelectedHero||[portraitMedia.matches?video.dataset.srcSmall:video.dataset.src, 'assets/media/intro-'+(portraitMedia.matches?'portrait-fast.webm':'desktop-final.webm')];}
  function setSource(index){const src=sourceList()[index];if(!src)return false;sourceAttempt=index;video.classList.remove('playing');video.defaultMuted=true;video.muted=true;video.playsInline=true;video.autoplay=true;video.src=src;video.load();return true;}
  function allowed(){return filmReady&&chosen&&!blocked()&&!document.hidden&&view==='home'&&!document.body.classList.contains('journey-scene')&&!manualPause&&!dialog.open;}
  function stopFilm(unload=false){attemptId++;video.pause();video.classList.remove('playing');if(unload&&video.hasAttribute('src')){video.removeAttribute('src');video.load();sourceAttempt=0;}filmButton();}
  function tryPlay(manual=false){if(blocked()||(!manual&&!allowed()))return;const id=++attemptId;if(!video.hasAttribute('src'))setSource(0);video.muted=true;video.play().catch(err=>{if(id!==attemptId)return;if(err.name==='NotSupportedError'&&sourceAttempt===0&&setSource(1)){tryPlay(manual);return;}video.classList.remove('playing');filmButton();});}
  function playVideo(manual=false){tryPlay(manual);}
  function updateFilm(){toggle.hidden=!!blocked();if(!allowed()){stopFilm(blocked());return;}if(video.paused)playVideo();}
  updatePoster();portraitMedia.addEventListener('change',()=>{updatePoster();stopFilm(true);updateFilm();});
  toggle.addEventListener('click',()=>{if(video.paused&&!blocked()){manualPause=false;filmReady=true;playVideo(true);}else{manualPause=true;stopFilm();}});
  video.addEventListener('playing',()=>video.classList.add('playing'));
  video.addEventListener('error',()=>{video.classList.remove('playing');if(allowed()&&video.hasAttribute('src')&&sourceAttempt===0&&setSource(1))tryPlay();else filmButton();});
  for(const event of ['play','pause'])video.addEventListener(event,filmButton);
  document.addEventListener('visibilitychange',updateFilm);
  reduced.addEventListener('change',updateFilm);
  navigator.connection?.addEventListener?.('change',updateFilm);
  const panel=home.querySelector('.hero-panel'), slides=[...panel.querySelectorAll('.hero-slide')], win=panel.querySelector('.panel-window'), prev=panel.querySelector('.panel-prev'), next=panel.querySelector('.panel-next'), count=panel.querySelector('.panel-count');
  let active=0, start=null;
  const digits=n=>String(n).padStart(2,'0').replace(/\d/g,d=>fa?'۰۱۲۳۴۵۶۷۸۹'[d]:d);
  const wrap=(n,total)=>((n%total)+total)%total;
  // Physical finger movement: Persian advances on a right swipe; English on a left swipe.
  const swipeDelta=dx=>(fa?dx>0:dx<0)?1:-1;
  const carouselState={home:{timer:null,manual:false},journey:{timer:null,manual:false}};
  const interval=3000;
  function stopTimer(state){if(state.timer!==null){clearInterval(state.timer);state.timer=null;}}
  function takeControl(which){const state=carouselState[which];state.manual=true;stopTimer(state);}
  function syncCarousels(){
    const visible=chosen&&!dialog.open&&!document.hidden&&!reduced.matches&&!mast.classList.contains('menu-open')&&view==='home';
    const inJourney=document.body.classList.contains('journey-scene');
    for(const [key,state] of Object.entries(carouselState)){
      const enabled=visible&&!state.manual&&(key==='journey'?inJourney:!inJourney);
      if(!enabled)stopTimer(state);
      else if(state.timer===null)state.timer=setInterval(()=>{if(key==='home')showPanel(active+1);else showStage(stage+1);},interval);
    }
  }
  function showPanel(n,manual=false){if(manual)takeControl('home');n=wrap(n,slides.length);active=n;slides.forEach((s,i)=>{s.inert=i!==n;s.setAttribute('aria-hidden',String(i!==n));});win.scrollTop=0;count.textContent=digits(n+1)+' / '+digits(slides.length);const live=panel.querySelector('.panel-live');live.setAttribute('aria-live',manual?'polite':'off');live.textContent=count.textContent+' — '+slides[n].querySelector('h1,h2,.hero-summary').textContent;panel.style.setProperty('--panel-progress',((n+1)/slides.length*100)+'%');}
  prev.addEventListener('click',()=>showPanel(active-1,true));next.addEventListener('click',()=>showPanel(active+1,true));
  document.addEventListener('keydown',e=>{if(view!=='home'||journey.contains(e.target)||document.body.classList.contains('journey-scene')||dialog.open||mast.classList.contains('menu-open')||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('input,textarea,select,[contenteditable],.mast')||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();showPanel(active+(e.key===(fa?'ArrowLeft':'ArrowRight')?1:-1),true);});
  panel.addEventListener('touchstart',e=>{start=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});
  win.addEventListener('wheel',e=>{if(win.scrollHeight>win.clientHeight+1)e.stopPropagation();},{passive:true});
  panel.addEventListener('touchcancel',()=>start=null,{passive:true});
  panel.addEventListener('touchend',e=>{if(!start)return;const dx=e.changedTouches[0].clientX-start[0],dy=e.changedTouches[0].clientY-start[1];start=null;if(win.scrollHeight>win.clientHeight+1&&Math.abs(dy)>Math.abs(dx)){e.stopPropagation();return;}if(Math.abs(dx)>45&&Math.abs(dx)>1.5*Math.abs(dy))showPanel(active+(swipeDelta(dx)),true);},{passive:true});
  document.addEventListener('visibilitychange',syncCarousels);reduced.addEventListener('change',syncCarousels);
  // The exact cubic endpoints define both the milestone coordinates and the painted segments.
  function metricsFor(p){let m=pathMetrics.get(p);if(m)return m;const svg=p.ownerSVGElement,box=svg.viewBox.baseVal,nums=p.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);let x=nums[0],y=nums[1];const points=[[x,y]],segments=[];for(let j=2;j<nums.length;j+=6){const seg=nums.slice(j,j+6),line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('class','route-segment');line.setAttribute('d',`M${x} ${y} C${seg.join(' ')}`);line.setAttribute('visibility','hidden');svg.insertBefore(line,svg.querySelector('.route-light'));segments.push({line,length:line.getTotalLength()});[x,y]=seg.slice(4);points.push([x,y]);}const mobile=svg.classList.contains('mobile');journey.querySelectorAll('[data-stage]').forEach((node,i)=>{node.style.setProperty(mobile?'--mx':'--x',100*(points[i][0]-box.x)/box.width+'%');node.style.setProperty(mobile?'--my':'--y',100*(points[i][1]-box.y)/box.height+'%');});m={points,segments};pathMetrics.set(p,m);return m;}
  function drawPath(fraction){for(const svg of journey.querySelectorAll('.royal-route')){if(!svg.isConnected||getComputedStyle(svg).display==='none'||!svg.getBoundingClientRect().width)continue;const p=svg.querySelector('.route-fill'),light=svg.querySelector('.route-light'),m=metricsFor(p),current=Math.min(5,Math.max(0,fraction)),lo=Math.floor(current),t=current-lo;for(const [i,{line,length}] of m.segments.entries()){if(i<lo){line.setAttribute('visibility','visible');line.style.strokeDasharray='none';line.style.strokeDashoffset='0';}else if(i===lo&&t>0){line.setAttribute('visibility','visible');line.style.strokeDasharray=`${length} ${length}`;line.style.strokeDashoffset=String(length*(1-t));}else line.setAttribute('visibility','hidden');}const pt=t>0?m.segments[lo].line.getPointAtLength(m.segments[lo].length*t):{x:m.points[lo][0],y:m.points[lo][1]};light.setAttribute('cx',pt.x);light.setAttribute('cy',pt.y);svg.classList.add('ready');}}
  function showStage(index,manual=false){const nodes=[...journey.querySelectorAll('[data-stage]')];if(manual)takeControl('journey');index=wrap(index,nodes.length);journey.querySelector('.stage-copy').setAttribute('aria-live',manual?'polite':'off');const from=stageMotion;stage=index;nodes.forEach((node,i)=>{node.setAttribute('aria-pressed',String(i===index));node.classList.toggle('passed',i<index);});journey.querySelectorAll('[data-stage-copy]').forEach((article,i)=>{article.hidden=i!==index;article.inert=i!==index;});cancelAnimationFrame(animation);if(reduced.matches||from===index){stageMotion=index;drawPath(index);}else{const start=performance.now();function draw(now){const fraction=Math.min(1,(now-start)/620);stageMotion=from+(index-from)*(1-(1-fraction)**3);drawPath(stageMotion);if(fraction<1)animation=requestAnimationFrame(draw);}animation=requestAnimationFrame(draw);}}
  let viewportFrame=0;
  function syncViewport(){cancelAnimationFrame(viewportFrame);viewportFrame=requestAnimationFrame(()=>{if(document.body.classList.contains('journey-scene'))drawPath(stageMotion);});}
  window.addEventListener('resize',syncViewport,{passive:true});
  window.addEventListener('orientationchange',()=>{closeMenu();syncViewport();},{passive:true});
  window.visualViewport?.addEventListener('resize',syncViewport,{passive:true});reduced.addEventListener('change',()=>{cancelAnimationFrame(animation);stageMotion=stage;drawPath(stage);});
  function scrollHome(name,animate=false) {
    const y=0;
    window.scrollTo({top:y,behavior:animate && !reduced.matches?'smooth':'instant'});
  }
  // The thread is the navigation; native scrolling remains available for keyboard / zoom.
  let touchStart=null, gestureLocked=false;
  journey.addEventListener('touchstart',e=>{touchStart=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null;},{passive:true});journey.addEventListener('touchcancel',()=>touchStart=null,{passive:true});
  journey.addEventListener('touchend',e=>{if(!touchStart)return;const dx=e.changedTouches[0].clientX-touchStart[0],dy=e.changedTouches[0].clientY-touchStart[1];touchStart=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4)showStage(stage+(swipeDelta(dx)),true);},{passive:true});
  function sceneStep(direction){if(!chosen||dialog.open||gestureLocked)return;const next=direction>0?'journey':'intro';if(view!=='home'||location.hash===`#${next}`)return;gestureLocked=true;navigate(`#${next}`);setTimeout(()=>gestureLocked=false,850);}
  main.addEventListener('wheel',e=>{if(view!=='home'||Math.abs(e.deltaY)<18||dialog.open)return;const bottom=main.scrollTop+main.clientHeight>=main.scrollHeight-2;const top=main.scrollTop<=0;if((e.deltaY>0&&bottom&&!document.body.classList.contains('journey-scene'))||(e.deltaY<0&&top&&document.body.classList.contains('journey-scene'))){e.preventDefault();sceneStep(e.deltaY);}},{passive:false});
  let sceneTouch;main.addEventListener('touchstart',e=>{sceneTouch=[e.touches[0].clientX,e.touches[0].clientY];},{passive:true});main.addEventListener('touchend',e=>{if(!sceneTouch||view!=='home')return;const dx=e.changedTouches[0].clientX-sceneTouch[0],dy=e.changedTouches[0].clientY-sceneTouch[1];sceneTouch=null;if(Math.abs(dy)<75||Math.abs(dy)<Math.abs(dx)*1.5)return;const bottom=main.scrollTop+main.clientHeight>=main.scrollHeight-3,top=main.scrollTop<=0;if(dy<0&&bottom&&!document.body.classList.contains('journey-scene'))sceneStep(1);else if(dy>0&&top&&document.body.classList.contains('journey-scene'))sceneStep(-1);},{passive:true});
  const names=fa?['آغاز','مسیر همراهی','درباره ما','مشاوره']:['Home','The Journey','About Us','Consultation'];
  const indexOf=(hash)=>{const raw=hash.replace(/^#/, '').split('/')[0];const n=aliases[raw]||raw;return n==='journey'?1:n==='founders'?2:['consult','calendar','contact','privacy'].includes(n)?3:0};
  const numeral=n=>String(n).padStart(2,'0').replace(/\d/g,d=>fa?'۰۱۲۳۴۵۶۷۸۹'[Number(d)]:d);
  let currentLeaf=0;
  const sweep=document.querySelector('.thread-sweep');
  function updateSpine(){currentLeaf=indexOf(location.hash);document.body.style.setProperty('--progress',(currentLeaf+1)/4);const count=`${numeral(currentLeaf+1)} / ${numeral(4)}`;for(const [sel,text] of [['.spine-index',count],['.footer-index',count],['.spine-name',names[currentLeaf]]]){const node=document.querySelector(sel);if(node)node.textContent=text;}}
  // Commit navigation synchronously. Animation is cosmetic and never gates routing.
  function animateRoute(apply,next){
    if(typeof main.getAnimations==='function')main.getAnimations().forEach(a=>a.cancel());
    apply();
    if(!reduced.matches&&typeof main.animate==='function'){
      try{main.animate([{opacity:.12},{opacity:1}],{duration:520,easing:'ease-out'});}catch(_){}
    }
  }
  function navigate(hash,path=''){
    if(hash===location.hash&&(!path||location.pathname===path)){route(true);return;}
    animateRoute(()=>{history.pushState(null,'',path+hash);route(true);},indexOf(hash));
  }
  function setupForm(form){if(form.dataset.ready)return;form.dataset.ready='yes';const phone=form.elements.phone;function validate(){const value=phone.value.trim(),digits=value.replace(/[^0-9۰-۹٠-٩]/g,'');phone.setCustomValidity(!value||(/^\+?[0-9۰-۹٠-٩ ()\-]+$/.test(value)&&digits.length>=6&&digits.length<=18)?'':(fa?'لطفاً شمارهٔ تماس معتبری وارد کنید.':'Enter a valid phone number.'));}phone.addEventListener('input',validate);phone.addEventListener('change',validate);}
  // Compact screens use four short steps without changing submitted field names.
  function setupEnquirySteps(form){
    if(form.dataset.stepsReady)return;form.dataset.stepsReady='yes';
    const mq=matchMedia('(max-width:760px), (max-height:780px)');
    const groups=[['fullName','email','phone'],['education','grade'],['birthday','institution','major'],['serviceInterest','message','consent']];
    const titles=fa?['اطلاعات تماس','مقطع و پایهٔ تحصیلی','اطلاعات تکمیلی (اختیاری)','هدف و تأیید درخواست']:['Contact details','Education level and grade','Additional details (optional)','Goal and consent'];
    const items=groups.map(group=>group.map(name=>form.elements.namedItem(name).closest('label')));
    const privacy=form.querySelector('.privacy'),submit=form.querySelector('[type=submit]');
    const title=document.createElement('p');title.className='enquiry-step-title';title.setAttribute('aria-live','polite');title.tabIndex=-1;
    form.prepend(title);const actions=document.createElement('div');actions.className='enquiry-step-actions';
    const prev=document.createElement('button'),next=document.createElement('button');
    prev.type=next.type='button';prev.className='btn outline';next.className='btn solid';prev.textContent=fa?'مرحله قبل':'Back';next.textContent=fa?'ادامه':'Continue';actions.append(prev,next);submit.before(actions);
    let step=0;
    function show(focus=false){const compact=mq.matches;form.classList.toggle('stepped',compact);title.hidden=actions.hidden=!compact;for(let i=0;i<items.length;i++)for(const item of items[i])item.hidden=compact&&i!==step;
      privacy.hidden=compact&&step!==3;submit.hidden=compact&&step!==3;prev.hidden=step===0;next.hidden=step===3;actions.hidden=!compact||step===3&&prev.hidden;
      title.textContent=(step+1).toLocaleString(fa?'fa-IR':'en')+' / '+(4).toLocaleString(fa?'fa-IR':'en')+' · '+titles[step];
      if(focus){main.scrollTop=0;title.focus({preventScroll:true});}}
    prev.addEventListener('click',()=>{if(step>0){step--;show(true);}});
    next.addEventListener('click',()=>{for(const label of items[step]){const control=label.querySelector('input,select,textarea');if(!control.reportValidity())return;}if(step<3){step++;show(true);}});
    form.addEventListener('invalid',e=>{if(!mq.matches)return;const i=items.findIndex(group=>group.some(label=>label.contains(e.target)));if(i>=0&&i!==step){step=i;show();}},true);
    form.addEventListener('keydown',e=>{if(mq.matches&&step<3&&e.key==='Enter'&&e.target.matches('input:not([type=checkbox])')){e.preventDefault();next.click();}});
    mq.addEventListener('change',()=>show());show();
  }
  function setupFounders(section){if(!section||section.dataset.ready)return;section.dataset.ready='yes';for(const card of section.querySelectorAll('.founder')){const frame=card.querySelector('.portrait-frame'),button=card.querySelector('.portrait-toggle'),overlay=card.querySelector('.founder-overlay'),close=overlay?.querySelector('.bio-close');if(!frame||!button||!overlay||!close)continue;let pinned=false;function open(){overlay.hidden=false;button.setAttribute('aria-expanded','true');}function hide(focus=false){pinned=false;overlay.hidden=true;button.setAttribute('aria-expanded','false');if(focus)button.focus();}frame.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&!pinned)open();});frame.addEventListener('pointerleave',()=>{if(!pinned&&!overlay.contains(document.activeElement))hide();});button.addEventListener('click',()=>{if(pinned){hide(true);return;}pinned=true;open();close.focus({preventScroll:true});});close.addEventListener('click',()=>hide(true));frame.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hide(true);}});frame.addEventListener('focusout',e=>{if(!pinned&&!frame.contains(e.relatedTarget)&&!frame.matches(':hover'))hide();});}}
  function markNav(name) {
    document.querySelectorAll('.mast a[href^="#"],.mast a[href="/#journey"]').forEach(a=>{
      const match=a.hash==='#'+name || (name==='calendar' && a.hash==='#consult');
      if(match)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
    });
  }
  function route(focus=true,animate=false) {
    const [raw,key='']=location.hash.slice(1).split('/');
    const name=aliases[raw] || raw || 'intro';
    const page=['consult','calendar','founders','contact'].includes(name)?name:name==='privacy'?'consult':'home';
    if(!cache.has(page))cache.set(page,document.getElementById('view-'+page).content.firstElementChild.cloneNode(true));
    if(view!==page){view=page;main.replaceChildren(cache.get(page));main.dataset.view=page;document.body.classList.toggle('home-lock',page==='home');}
    document.body.classList.toggle('journey-scene',page==='home' && name==='journey');
    const inJourney=page==='home'&&name==='journey',intro=home.querySelector('#intro');
    const enteringJourney=inJourney&&journey.hidden;
    intro.hidden=inJourney;intro.inert=inJourney;journey.hidden=!inJourney;journey.inert=!inJourney;
    updateFilm();
    markNav(page==='home'?name:page);updateSpine();main.scrollTop=0;if(name==='journey'&&page==='home'){if(/^[0-5]$/.test(key))showStage(Number(key));else showStage(enteringJourney?0:stage);requestAnimationFrame(()=>drawPath(stageMotion));}syncCarousels();
    if(page==='home'){
      if(focus && name==='journey')journey.focus({preventScroll:true});
      else if(focus)main.focus({preventScroll:true});
      requestAnimationFrame(()=>{if(view==='home')scrollHome('intro',animate);});
    } else {
      if(focus)main.focus({preventScroll:true});
      window.scrollTo({top:0,behavior:'instant'});
    }
    if(page==='founders')setupFounders(main.querySelector('.founders'));
    if(page==='consult'){
      let draft;
      try{draft=JSON.parse(read('vh-language-draft'));}catch(_){}
      write('vh-language-draft',null);window.VellumEducation.hydrate(main.querySelector('form'),draft);setupForm(main.querySelector('form'));setupEnquirySteps(main.querySelector('form'));
      if(name==='privacy'){const privacy=main.querySelector('details');privacy.hidden=false;privacy.open=true;}
    }
    if(page==='calendar')booking().then(m=>{if(view==='calendar')m.openCalendar(key);}).catch(()=>{
      if(view==='calendar')document.getElementById('calendar-area').textContent=fa?'بارگیری تقویم ممکن نشد. صفحه را دوباره باز کنید.':'The calendar could not load. Please reload.';
    });
  }
  document.addEventListener('click',event=>{const link=event.target.closest?.('a[href^="#"],a[href="/#journey"]');if(!link||link.classList.contains('skip')||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();closeMenu();navigate(link.hash,link.getAttribute('href')==='/#journey'?'/':'');});
  main.addEventListener('click',event=>{
    const node=event.target.closest('button');if(!node || !journey.contains(node))return;
    if(node.hasAttribute('data-stage'))showStage(Number(node.dataset.stage),true);
    if(node.hasAttribute('data-delta'))showStage(stage+Number(node.dataset.delta),true);
  });
  document.addEventListener('keydown',event=>{
    if(view!=='home'||!document.body.classList.contains('journey-scene')||dialog.open||mast.classList.contains('menu-open')||event.target.closest?.('.mast,input,textarea,select,[contenteditable]')||event.altKey||event.ctrlKey||event.metaKey||!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();showStage(stage+((event.key==='ArrowDown'||event.key===(fa?'ArrowLeft':'ArrowRight'))?1:-1),true);
    journey.querySelector('[data-stage="'+stage+'"]').focus({preventScroll:true});
  });
  main.addEventListener('submit',async e=>{
    if(e.target.id!=='enquiry-form')return;e.preventDefault();
    const form=e.target;
    try{await (await booking()).submitEnquiry(form);}catch(_){
      const s=form.querySelector('#enquiry-status');s.className='status error';s.textContent=fa?'ثبت درخواست تأیید نشد. دوباره تلاش کنید.':'We could not verify your enquiry. Please try again.';
    }
  });
  function reveal(){
    chosen=true;document.documentElement.classList.remove('language-entry');document.documentElement.classList.add('language-chosen');
    filmButton();syncCarousels();
    // Give the mobile poster, text and fonts priority over the film transfer.
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!portraitMedia.matches){filmReady=true;updateFilm();return;}
      const poster=home.querySelector('.hero-poster');
      const critical=Promise.allSettled([poster?.decode?.(),document.fonts?.ready]);
      Promise.race([critical,new Promise(resolve=>setTimeout(resolve,1500))]).then(()=>{
        setTimeout(()=>{filmReady=true;updateFilm();},350);
      });
    }));
  }
  function openChooser(first) {
    closeMenu();dismiss.hidden=first;dialog.classList.remove('leaving');if(!dialog.open)dialog.showModal();video.pause();
    dialog.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.lang===lang)));
    dialog.querySelector('[data-lang="'+lang+'"]').focus({preventScroll:true});
  }
  function choose(choice) {
    if(switching)return;switching=true;try{localStorage.setItem('vh-lang',choice)}catch(_){}document.cookie='vh-lang='+choice+'; Max-Age=31536000; Path=/; SameSite=Lax';dialog.classList.add('leaving');
    const finish=()=>{
      if(choice!==lang){
        const form=main.querySelector('#enquiry-form');
        if(form){const data=Object.fromEntries(new FormData(form));delete data.website;write('vh-language-draft',JSON.stringify(data));}
        if(view==='home'&&!document.body.classList.contains('journey-scene'))write('vh-language-panel',String(active));
        const url=new URL(choice==='fa'?'index.html':'en.html',location.href);
        url.search=location.search;url.hash=document.body.classList.contains('journey-scene')?'#journey/'+stage:location.hash;location.assign(url.href);return;
      }
      if(dialog.open)dialog.close();switching=false;const first=!chosen;reveal();
      (first?main:document.getElementById('language-control')).focus({preventScroll:true});
    };
    setTimeout(finish,dialog.open&&!reduced.matches?230:0);
  }
  dialog.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>choose(b.dataset.lang)));
  dialog.addEventListener('click',e=>{if(e.target===dialog&&chosen)choose(lang);});
  dismiss.addEventListener('click',()=>choose(lang));
  dialog.addEventListener('cancel',e=>{e.preventDefault();if(chosen)choose(lang);});
  document.getElementById('language-control').addEventListener('click',()=>choose(fa?'en':'fa'));
  document.querySelector('.skip').addEventListener('click',e=>{e.preventDefault();main.focus();});
  window.addEventListener('hashchange',()=>animateRoute(()=>route(),indexOf(location.hash)));
  const previous=window.vhRequireLanguage?null:window.vhInitialLanguage;
  if(previous && previous!==lang && !/\/(en|index)\.html$/.test(location.pathname)){
    const url=new URL(previous==='en'?'en.html':'index.html',location.href);url.search=location.search;url.hash=location.hash;location.replace(url.href);return;
  }
  if(!previous)openChooser(true);
  showPanel(0);showStage(0);route(false);const savedPanel=read('vh-language-panel');write('vh-language-panel',null);if(savedPanel!==null&&view==='home'&&!document.body.classList.contains('journey-scene'))showPanel(Number(savedPanel));
  if(previous)reveal();
})();
