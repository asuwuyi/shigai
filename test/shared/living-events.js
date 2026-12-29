// Optional, authored Scene events. No network, author writes or persistent visitor storage.
(function(global){
  'use strict';
  const dataApi=()=>global.ShiGaiLivingEventData||(typeof require==='function'?require('./living-event-data'):null);
  const clean=(v,n=120)=>String(v??'').trim().slice(0,n);
  const num=(v,min,max,f)=>Number.isFinite(Number(v))?Math.max(min,Math.min(max,Number(v))):f;
  const clock=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v))?String(v):'00:00';
  function lineId(event,kind,index){
    const saved=event?.dialogueIds?.[kind]?.[index];if(typeof saved==='string'&&!['__proto__','constructor','prototype'].includes(saved)&&/^[a-zA-Z0-9_-]{1,100}$/.test(saved))return saved;
    const text=String(event?.[kind]?.[index]??'');let hash=2166136261;for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
    const duplicate=(event?.[kind]||[]).slice(0,index).filter(v=>String(v)===text).length;return 'line-'+kind+'-'+(hash>>>0).toString(36)+'-'+duplicate;
  }
  function ensureDialogueIds(event){event.dialogueIds=Object.fromEntries(['lines','replies'].map(kind=>[kind,(event[kind]||[]).map((_,index)=>lineId(event,kind,index))]));return event.dialogueIds;}
  function normalizeDialogueStyles(value){
    const result={};for(const [id,raw] of Object.entries(value&&typeof value==='object'?value:{}).slice(0,100)){
      if(['__proto__','constructor','prototype'].includes(id)||!/^[a-zA-Z0-9_-]{1,100}$/.test(id)||!raw||typeof raw!=='object')continue;const style={};
      for(const [key,min,max] of [['x',-9600,9600],['y',-9600,9600],['scale',.1,10],['fontSize',12,160],['maxWidth',120,960],['rotation',-720,720],['lineHeight',.8,3],['minHeight',0,1600],['pageLines',1,6]])if(raw[key]!==undefined&&Number.isFinite(Number(raw[key])))style[key]=num(raw[key],min,max,0);
      if(['auto','left','center','right'].includes(raw.align))style.align=raw.align;if(raw.fixedWidth!==undefined)style.fixedWidth=raw.fixedWidth===true;if(style.pageLines!==undefined)style.pageLines=Math.round(style.pageLines);
      if(['above','below','left','right','center'].includes(raw.anchor))style.anchor=raw.anchor;if(Object.keys(style).length)result[id]=style;
    }return result;
  }
  function normalize(items){
    const ids=new Set();return (Array.isArray(items)?items:[]).slice(0,100).map((v,i)=>{
      v=v&&typeof v==='object'?v:{};let id=clean(v.id)||'event-'+(i+1),suffix=0;while(ids.has(id))id='event-'+(i+1)+'-'+(++suffix);ids.add(id);
      const styles=normalizeDialogueStyles(v.dialogueStyles),extras=Object.keys(styles).length?{dialogueStyles:styles}:{};
      if(clean(v.templateId))return {id,templateId:clean(v.templateId),objectId:clean(v.objectId),mediaObjectId:clean(v.mediaObjectId),enabled:v.enabled===true,...extras,...(v.clickPolicy==='original-first'?{clickPolicy:'original-first'}:{})};
      const condition=dataApi()?.normalize(v.dataCondition)||(dataApi()?.hasTokens([...(Array.isArray(v.lines)?v.lines:[]),...(Array.isArray(v.replies)?v.replies:[])])?{type:'unavailable'}:null);
      const values={},dialogueIds={};for(const kind of ['lines','replies']){values[kind]=[];dialogueIds[kind]=[];for(const [index,value]of (Array.isArray(v[kind])?v[kind]:[]).slice(0,50).entries()){const text=clean(value,500);if(text){values[kind].push(text);if(v.dialogueIds)dialogueIds[kind].push(lineId(v,kind,index));}}}
      if(v.dialogueIds)extras.dialogueIds=dialogueIds;
      return {...extras,...(condition?{dataCondition:condition}:{}),...(v.pageLines!==undefined?{pageLines:Math.round(num(v.pageLines,1,6,3))}:{}),...(v.readingTime!==undefined?{readingTime:v.readingTime!==false}:{}),...(v.displayMode==='continuous'?{displayMode:'continuous',interval:num(v.interval,5,300,10)}:{}),...(v.clickPolicy==='original-first'?{clickPolicy:'original-first'}:{}),id,name:clean(v.name)||'新生活事件',enabled:v.enabled===true,objectId:clean(v.objectId),mediaObjectId:clean(v.mediaObjectId),trigger:['time','click','both'].includes(v.trigger)?v.trigger:'click',start:clock(v.start),end:clock(v.end),...values,duration:num(v.duration,2,120,8),cooldown:num(v.cooldown,0,1440,60),dailyLimit:Math.round(num(v.dailyLimit,1,20,2)),priority:Math.round(num(v.priority,0,10,0))};
    });
  }
  function normalizeLibrary(items){
    const ids=new Set();return (Array.isArray(items)?items:[]).slice(0,500).filter(v=>v&&typeof v==='object').map((v,i)=>{const [event]=normalize([{...v,templateId:undefined,objectId:'',mediaObjectId:''}]);if(ids.has(event.id))throw Error('生活事件庫有重複ID。');ids.add(event.id);const {objectId,mediaObjectId,enabled,clickPolicy,...template}=event;return template;});
  }
  function resolveScene(scene,library=[]){
    const templates=new Map(normalizeLibrary(library).map(e=>[e.id,e]));
    const events=normalize(scene?.livingEvents).flatMap(binding=>{if(!binding.templateId)return [binding];const source=templates.get(binding.templateId);if(!source)return [];const {templateId,...local}=binding;return [{...source,...local,...((source.dialogueStyles||local.dialogueStyles)?{dialogueStyles:{...source.dialogueStyles,...local.dialogueStyles}}:{})}];});
    return {...scene,...(Array.isArray(scene?.livingEvents)?{livingEvents:events}:{})};
  }
  function localClock(scene,date=new Date()){
    const z=scene?.background?.weather?.timeZone;let options={year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'};
    if(z&&z!=='visitor')try{new Intl.DateTimeFormat('en',{timeZone:z});options.timeZone=z;}catch{}
    const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',options).formatToParts(date).map(x=>[x.type,x.value]));return {day:p.year+'-'+p.month+'-'+p.day,minute:Number(p.hour)*60+Number(p.minute)};
  }
  function inWindow(event,minute){const n=s=>Number(s.slice(0,2))*60+Number(s.slice(3)),a=n(event.start),b=n(event.end);return a===b|| (a<b?minute>=a&&minute<b:minute>=a||minute<b);}
  function eligible(event,scene,{now=new Date(),stats,click=false,data}={}){
    if(event.dataCondition&&!dataApi()?.evaluate(event.dataCondition,scene,data,now).matches)return false;
    if(!event.enabled||!event.lines?.length||!scene?.objects?.some(o=>o.id===event.objectId&&o.visible!==false))return false;
    if(event.displayMode!=='continuous'&&(click?event.trigger==='time':event.trigger==='click'))return false;
    const time=localClock(scene,now);if((event.displayMode==='continuous'||event.trigger!=='click')&&!inWindow(event,time.minute))return false;
    if(stats?.dismissedDay===time.day)return false;
    // Visitor-initiated dialogue remains available after timeout; throttles govern automatic reminders.
    return event.displayMode==='continuous'||click||!(stats&&((stats.day===time.day&&stats.count>=event.dailyLimit)||now.getTime()-stats.last<event.cooldown*60000));
  }
  const history=new Map(),controllers=new Set();let major=null;
  function mount({container,scene,replace,preview=false,suppressAuto=false,canStart=()=>true,random=Math.random,now=()=>new Date()}){
    const events=normalize(scene.livingEvents);let current=null,timer=null,ended=false,observer;const abort=new AbortController(),session=preview?new Map():history;
    const standby=new Map();let liveData=null,dataRequest=null,nextDataAt=0;
    const conditioned=events.filter(e=>e.enabled&&e.dataCondition);
    const dataResult=event=>dataApi()?.evaluate(event.dataCondition,scene,liveData,now())||{matches:!event.dataCondition,variables:{}};
    const canCondition=event=>!event.dataCondition||dataResult(event).matches;
    function renderDialogue(actor,event,line,kind,index){const result=dataResult(event),styled={...event,dialogueStyle:event.dialogueStyles?.[lineId(event,kind,index)],dialogueKind:kind,dialogueIndex:index};return replace(actor,event.dataCondition?{...styled,dataSource:result.source}:styled,event.dataCondition?dataApi().format(line,result,scene):line);}
    function refreshData(){
      if(!conditioned.length||dataRequest||Date.now()<nextDataAt||ended||global.document.hidden||!dataApi())return;
      dataRequest=dataApi().read(scene,conditioned.map(e=>e.dataCondition.type)).then(value=>{if(ended)return;liveData=value;nextDataAt=Date.now()+900000;container.dispatchEvent(new CustomEvent('living-data-status',{detail:conditioned.map(e=>({id:e.id,...dataResult(e)}))}));tick();}).catch(()=>{liveData=null;nextDataAt=Date.now()+300000;}).finally(()=>{dataRequest=null;});
    }
    const hasContent=actor=>Boolean(String(actor?.text||'').trim())||Boolean(actor?.textDisplay&&['time','date','datetime'].includes(actor.textDisplay.source));
    const actorFor=e=>scene.objects.find(o=>o.id===e.objectId&&o.visible!==false);
    const paused=new Set();const key=e=>scene.id+':'+e.id;
    const sorted=events.slice().sort((a,b)=>b.priority-a.priority);
    function standbyEligible(event) {
      const actor=actorFor(event),time=localClock(scene,now());
      return !!actor&&!hasContent(actor)&&event.enabled&&event.lines.length&&!paused.has(event.id)
        &&canCondition(event)&&inWindow(event,time.minute)&&session.get(key(event))?.dismissedDay!==time.day;
    }
    function clearStandby(id) {
      const entry=standby.get(id);if(!entry)return;
      clearTimeout(entry.timer);entry.restore();standby.delete(id);
    }
    function armStandby(entry) {
      clearTimeout(entry.timer);if(entry.restore.hasNextPage?.())return;
      const seconds=Math.max(entry.event.interval||entry.event.duration,entry.restore.readingSeconds?.()||0);
      entry.timer=setTimeout(()=>refreshStandby(entry.event.objectId),seconds*1000);
    }
    function refreshStandby(rotateId) {
      if(ended||global.document.hidden||suppressAuto||!canStart()) {for(const id of [...standby.keys()])clearStandby(id);return;}
      const actors=new Set([...standby.keys(),...events.map(e=>e.objectId)]);
      for(const id of actors) {
        if(current?.event.objectId===id){clearStandby(id);continue;}
        const candidates=sorted.filter(e=>e.objectId===id&&standbyEligible(e));
        const top=candidates.filter(e=>e.priority===candidates[0]?.priority),previous=standby.get(id);
        let event=top.find(e=>e.id===previous?.event.id)||top[0];
        if(!event){clearStandby(id);continue;}
        const signature=JSON.stringify(dataResult(event).variables);
        if(previous&&event.id===previous.event.id&&rotateId!==id&&previous.signature===signature)continue;
        if(previous&&rotateId===id)event=top[(top.findIndex(e=>e.id===previous.event.id)+1)%top.length];
        const picked=choose(event.lines,previous?.event.id===event.id?previous.index:undefined);
        clearStandby(id);const restore=renderDialogue(actorFor(event),event,picked.text,'lines',picked.index);if(!restore)continue;
        const entry={event,restore,index:picked.index,timer:null,signature:JSON.stringify(dataResult(event).variables)};standby.set(id,entry);armStandby(entry);
      }
    }
    function finish(){
      if(!current)return;const focused=current.controls.contains(container.ownerDocument.activeElement),actorId=current.event.objectId;
      clearTimeout(current.timer);current.restore();current.controls.remove();current=null;
      if(focused)Array.from(container.querySelectorAll('[data-scene-object-id]')).find(n=>n.dataset.sceneObjectId===actorId)?.focus({preventScroll:true});
      if(major===controller)major=null;refreshStandby();
    }
    function scheduleDialogue(){
      if(!current||current.layoutPreview)return;clearTimeout(current.timer);
      // A multi-page line waits for the visitor; never expire unread pages.
      if(current.restore.hasNextPage?.())return;
      const event=current.event,continuous=event.displayMode==='continuous';
      const seconds=Math.max(continuous&&!current.reply?event.interval:event.duration,current.restore.readingSeconds?.()||0);
      current.timer=setTimeout(()=>{if(ended||!current)return;if(!hasContent(actorFor(event)))finish();else if(continuous&&eligible(event,scene,{now:now(),stats:session.get(key(event)),data:liveData}))show(event,false,false);else finish();},seconds*1000);
    }
    function choose(lines,last){if(!lines.length)return '';let i=Math.floor(random()*lines.length)%lines.length;if(lines.length>1&&i===last)i=(i+1)%lines.length;return {text:lines[i],index:i};}
    function show(event,force=false,reply=false,selection){
      if(!canCondition(event))return false;
      if(ended||(!force&&!(reply&&standbyEligible(event))&&!eligible(event,scene,{now:now(),stats:session.get(key(event)),click:reply,data:liveData})))return false;
      if(!preview&&major&&major!==controller)return false;
      const actor=scene.objects.find(o=>o.id===event.objectId&&o.visible!==false);if(!actor)return false;
      const last=session.get(key(event));const kind=selection?.kind==='replies'&&event.replies.length?'replies':selection?'lines':reply&&event.replies.length?'replies':'lines';const pick=selection&&event[kind][selection.index]!==undefined?{text:event[kind][selection.index],index:selection.index}:choose(event[kind],last?.index);if(!pick)return false;
      finish();clearStandby(actor.id);const restore=renderDialogue(actor,event,pick.text,kind,pick.index);if(!restore)return false;
      const controls=container.ownerDocument.createElement('div');controls.className='living-event-controls';controls.setAttribute('role','group');controls.setAttribute('aria-label',event.name);const more=container.ownerDocument.createElement('details'),summary=container.ownerDocument.createElement('summary');summary.textContent='⋯';summary.setAttribute('aria-label','生活事件選項');more.append(summary);controls.append(more);
      for(const [label,action]of [['關閉',()=>{if(event.displayMode==='continuous'||!hasContent(actor))paused.add(event.id);finish();}],['今日不再提醒',()=>{const s=session.get(key(event))||{};session.set(key(event),{...s,dismissedDay:localClock(scene,now()).day});finish();}]]){const b=container.ownerDocument.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',e=>{e.stopPropagation();action();});more.append(b);}
      container.append(controls);current={event,restore,controls,index:pick.index,reply,timer:null,layoutPreview:selection?.static===true};if(!preview)major=controller;
      if(!force&&hasContent(actor)){const day=localClock(scene,now()).day;session.set(key(event),reply?{...last,last:now().getTime(),index:pick.index}:{day,count:(last?.day===day?last.count:0)+1,last:now().getTime(),index:pick.index,dismissedDay:last?.dismissedDay});if(session.size>500)session.delete(session.keys().next().value);}
      scheduleDialogue();container.dispatchEvent(new CustomEvent('living-event-start',{detail:{id:event.id}}));return true;
    }
    function click(e){if(e.target.closest('.living-event-controls, .scene-event-data-source'))return;const node=e.target.closest('[data-scene-object-id]');if(!node||!container.contains(node))return;const id=node.dataset.sceneObjectId;
      if(current?.event.objectId===id&&current.event.clickPolicy!=='original-first'){e.preventDefault();e.stopImmediatePropagation();if(current.restore.nextPage?.()){scheduleDialogue();return;}const event=current.event,pick=choose(event.replies.length?event.replies:event.lines,current.index);if(pick){current.restore();current.restore=renderDialogue(scene.objects.find(o=>o.id===id),event,pick.text,event.replies.length?'replies':'lines',pick.index);current.index=pick.index;current.reply=true;scheduleDialogue();}return;}
      const idle=standby.get(id);
      if(idle&&idle.event.clickPolicy!=='original-first'){
        e.preventDefault();e.stopImmediatePropagation();
        if(idle.restore.nextPage?.()){armStandby(idle);return;}
        show(idle.event,false,true);return;
      }
      // Ownership is stable while the authored event applies. Frequency limits
      // suppress dialogue, not silently switch a dialogue target into a link.
      const event=sorted.find(v=>v.objectId===id&&v.enabled&&v.lines.length&&canCondition(v)&&(hasContent(actorFor(v))||inWindow(v,localClock(scene,now()).minute))&&(v.displayMode==='continuous'||v.trigger!=='time')&&((v.displayMode!=='continuous'&&v.trigger==='click')||inWindow(v,localClock(scene,now()).minute)));
      if(!event||event.clickPolicy==='original-first')return;
      e.preventDefault();e.stopImmediatePropagation();
      if(eligible(event,scene,{now:now(),stats:session.get(key(event)),click:true,data:liveData}))show(event,false,true);
    }
    function tick(){
      clearTimeout(timer);if(ended)return;refreshData();if(current&&!canCondition(current.event))finish();if(!container.isConnected){destroy();return;}
      if(current&&(current.event.displayMode==='continuous'||!hasContent(actorFor(current.event)))&&!inWindow(current.event,localClock(scene,now()).minute))finish();
      refreshStandby();
      if(!global.document.hidden&&canStart()&&!suppressAuto&&!current){const e=sorted.find(v=>hasContent(actorFor(v))&&!paused.has(v.id)&&eligible(v,scene,{now:now(),stats:session.get(key(v)),data:liveData}));if(e)show(e);}
      timer=setTimeout(tick,30000);
    }
    function destroy(){if(ended)return;ended=true;clearTimeout(timer);finish();for(const id of [...standby.keys()])clearStandby(id);abort.abort();observer?.disconnect();controllers.delete(controller);}
    const controller={destroy,finish,refresh:tick,preview:(id,selection)=>{const event=events.find(e=>e.id===id);return event?show(event,true,false,selection):false;},get activeId(){return current?.event.id||'';},get isReplying(){return Boolean(current&&(current.reply||current.restore.hasNextPage?.()));}};
    container.addEventListener('click',click,{capture:true,signal:abort.signal});container.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('[data-living-event-target]')){e.preventDefault();e.target.click();}},{signal:abort.signal});
    global.document.addEventListener('visibilitychange',()=>{if(global.document.hidden){clearTimeout(timer);finish();for(const id of [...standby.keys()])clearStandby(id);}else tick();},{signal:abort.signal});
    if(global.MutationObserver){observer=new MutationObserver(()=>{if(!container.isConnected)destroy();});observer.observe(global.document.documentElement,{childList:true,subtree:true});}
    for(const event of events.filter(e=>e.enabled&&(e.displayMode==='continuous'||e.trigger!=='time'||!hasContent(actorFor(e)))&&e.clickPolicy!=='original-first')){const n=Array.from(container.querySelectorAll('[data-scene-object-id]')).find(n=>n.dataset.sceneObjectId===event.objectId);if(n){n.tabIndex=0;n.setAttribute('role','button');n.setAttribute('data-living-event-target','');n.setAttribute('aria-label',(n.getAttribute('aria-label')||event.name).replace(/(?:：點擊對話)+$/u,'')+'：點擊對話');n.style.cursor='pointer';}}
    controllers.add(controller);if(!suppressAuto)tick();return controller;
  }
  const api={normalize,lineId,ensureDialogueIds,normalizeDialogueStyles,normalizeLibrary,resolveScene,localClock,inWindow,eligible,mount};global.ShiGaiLivingEvents=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
