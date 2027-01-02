(() => {
  'use strict';
  const M=window.ShiGaiGamePresentationModel,S=window.ShiGaiGameSettings;
  const id=document.body.dataset.gamePresentation;
  if(!M?.ids.includes(id))return;
  const room=document.querySelector('main');if(!room)return;
  const params=new URLSearchParams(location.search),channel=params.get('studio-ui')||'';
  const design=/^[a-f0-9]{48}$/.test(channel)&&location.hostname==='127.0.0.1'&&parent!==window;
  const originalStyles=new WeakMap(),copyBases=new WeakMap(),nodes=new Map();
  let ui={theme:{...M.theme},phrases:{...M.phrases},messages:{},presentation:M.defaults()},selected='',edit=design,overlay=null,selectedHandle=null,activeDrag=null,scheduled=false;
  let previewAssets={};
  const make=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
  const button=(text,label)=>{const b=make('button',text);b.type='button';if(label)b.setAttribute('aria-label',label);return b;};
  const post=(type,extra={})=>{if(design)parent.postMessage({type,channel,gameId:id,...extra},'*');};
  function openDialog(dialog){window.dispatchEvent(new Event('shigai:navigation-open'));if(!dialog.open)dialog.showModal();}
  function dialog(key,title){
    let node=document.getElementById(key);if(node)return node;
    node=make('dialog',undefined,'game-ui-dialog');node.id=key;
    const bar=make('div',undefined,'game-ui-dialog-heading'),heading=make('h2',title),close=button('×','關閉');
    heading.id=key+'Title';node.setAttribute('aria-labelledby',heading.id);close.addEventListener('click',()=>node.close());bar.append(heading,close);node.append(bar,make('div',undefined,'game-ui-dialog-content'));document.body.append(node);
    node.addEventListener('keydown',event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();node.close();}});
    return node;
  }
  function header(titleNode,back){
    const heading=room.querySelector(':scope > header')||make('header');heading.classList.add('game-ui-heading');
    if(!heading.parentNode)room.prepend(heading);
    titleNode=titleNode||make('h1');titleNode.dataset.uiTitle='';if(!titleNode.id)titleNode.id='gameTitle';
    back=back||make('a','←');back.href='../../games.html';back.dataset.uiBack='';back.classList.add('game-ui-back');back.setAttribute('aria-label','返回遊戲室');
    if(!back.querySelector('img'))back.textContent='←';
    const help=document.getElementById('gameHelpButton')||document.getElementById('help')||button('?','玩法說明');if(!help.id)help.id='gameHelpButton';
    if(!help.parentNode){
      const helpDialog=dialog('gameUiHelp','玩法說明');const text=make('p');text.id='gameManagedInstructions';text.textContent=room.querySelector('#gameDescription')?.textContent||'點選畫面，開始遊玩。';helpDialog.lastElementChild.append(text);
      help.addEventListener('click',()=>openDialog(helpDialog));
    }
    const options=document.getElementById('gameOptionsButton')||document.getElementById('openLevels');
    heading.prepend(back,titleNode);heading.append(help);if(options)heading.append(options);
    for(const node of [...heading.querySelectorAll('.eyebrow,.edition,.vault-subtitle')])node.hidden=true;
    return heading;
  }
  function arrange(){
    room.classList.add('game-ui-room');const decoration=make('div',undefined,'game-ui-decoration');decoration.dataset.uiDecoration='';decoration.setAttribute('aria-hidden','true');room.prepend(decoration);
    if(id==='goddess'){
      const viewport=make('div',undefined,'game-ui-legacy-viewport');viewport.id='gameLegacyViewport';viewport.dataset.uiStage='';
      const target=room.querySelector('.game-tv-case')||document.getElementById('animation_container');
      if(target)viewport.append(target);room.append(viewport);
      const title=make('h1','企鵝女神的告誡');header(title,room.querySelector('.game-back'));
      const controls=make('div',undefined,'game-ui-controlbar');controls.dataset.uiControls='';
      const restart=button('重來');restart.id='gameLegacyRestart';restart.addEventListener('click',()=>location.reload());controls.append(restart);room.append(controls);
      const status=document.getElementById('gameStatus');if(status)status.classList.add('game-ui-load-status');
    }else if(id.startsWith('fate-')){
      const nav=room.querySelector(':scope > nav'),back=nav?.querySelector('a'),aside=room.querySelector('aside');
      const helpDialog=dialog('gameUiHelp','玩法說明');
      if(aside){const history=aside.querySelector('.history');if(history){const historyDialog=dialog('gameUiHistory','近期結果');historyDialog.lastElementChild.append(history);const hb=button('近期結果');hb.id='gameHistoryButton';hb.addEventListener('click',()=>openDialog(historyDialog));const actions=room.querySelector('.actions');actions?.append(hb);}helpDialog.lastElementChild.append(aside);}
      const help=button('?','玩法說明');help.id='gameHelpButton';help.addEventListener('click',()=>openDialog(helpDialog));
      room.querySelector(':scope > header')?.append(help);const heading=header(room.querySelector('h1'),back);heading.append(help);
      if(nav){for(const link of [...nav.children])helpDialog.lastElementChild.append(link);nav.remove();}
      const question=room.querySelector('label.question');if(question){const qd=dialog('gameUiQuestion','想問的事');qd.lastElementChild.append(question);const q=make('div');q.id='gameQuestionControl';const qb=button('想問的事');qb.addEventListener('click',()=>openDialog(qd));q.append(qb);room.querySelector('.actions')?.before(q);}
      const stage=document.getElementById('stage');if(stage)stage.dataset.uiStage='';
      const actions=room.querySelector('.actions');if(actions){actions.dataset.uiControls='';actions.classList.add('game-ui-controlbar');}
      const footer=room.querySelector('footer');if(footer)helpDialog.lastElementChild.append(footer);
      const description=document.getElementById('gameDescription');if(description)helpDialog.lastElementChild.prepend(description);
    }else if(id==='spot-difference'){
      const heading=room.querySelector('.game-bar'),title=document.getElementById('levelTitle'),back=room.querySelector('.back');
      if(heading){heading.classList.add('game-ui-heading');if(title)title.dataset.uiTitle='';if(back){back.dataset.uiBack='';back.setAttribute('aria-label','返回遊戲室');}}
      const helpDialog=dialog('gameUiHelp','玩法說明'),help=button('?','玩法說明');help.id='gameHelpButton';help.addEventListener('click',()=>openDialog(helpDialog));heading?.append(help);
      const hint=room.querySelector('.hint');if(hint)helpDialog.lastElementChild.append(hint);
      const intro=room.querySelector('.game-intro');if(intro){const progress=intro.querySelector('#progressDots');if(progress)room.querySelector('.game-stats')?.append(progress);helpDialog.lastElementChild.append(intro);}const options=document.getElementById('openLevels');if(options)heading?.append(options);
      const stage=document.getElementById('gameBoard');if(stage)stage.dataset.uiStage='';
      const controls=room.querySelector('.game-controls');if(controls){controls.dataset.uiControls='';controls.classList.add('game-ui-controlbar');}
    }else{
      const heading=header(room.querySelector('h1'),room.querySelector('.back-link,.heading>a'));
      if(id==='vault-memory'){const desc=document.getElementById('gameDescription');if(desc)document.getElementById('helpDialog')?.prepend(desc);const stage=document.getElementById('safe');if(stage)stage.dataset.uiStage='';const actions=room.querySelector('.actions');if(actions){actions.dataset.uiControls='';actions.classList.add('game-ui-controlbar');}const note=room.querySelector('.footnote');if(note)document.getElementById('helpDialog')?.append(note);}
      else{
        const area=room.querySelector('.play-area'),stage=area?.querySelector('.board-wrap,.board-viewport,.stage-wrap,#questionArea');if(stage)stage.dataset.uiStage='';
        const controls=make('div',undefined,'game-ui-controlbar');controls.dataset.uiControls='';
        for(const key of ['startButton','pauseButton','pause','restartButton','restart','hintButton','actionButton']){
          const n=document.getElementById(key);if(!n||n.closest('dialog')&&!n.closest('#gameOptions'))continue;controls.append(n);
        }
        if(area){area.append(controls);const touch=document.getElementById('gameControls');if(touch)controls.before(touch);}
      }
    }
    const options=document.getElementById('gameOptionsButton')||document.getElementById('openLevels'),controls=room.querySelector('[data-ui-controls]');if(options&&controls)controls.append(options);if(id.startsWith('fate-')){const question=document.getElementById('gameQuestionControl');if(question&&controls)controls.append(question);}
    const corners=make('div',undefined,'game-ui-corners');corners.setAttribute('aria-hidden','true');
    for(const [key,name]of [['Left','左下角裝飾'],['Right','右下角裝飾']]){const image=make('img');image.id='gameCorner'+key;image.alt='';image.draggable=false;image.decoding='async';image.loading='lazy';image.hidden=true;image.dataset.cornerDecoration=name;corners.append(image);}
    room.append(corners);
    const hosts=make('div',undefined,'game-ui-hosts');hosts.setAttribute('aria-hidden','true');
    for(const [key,name]of [['Left','企鵝原圖'],['Right','雞原圖']]){const image=make('img');image.id='gameHost'+key;image.alt='';image.draggable=false;image.decoding='async';image.loading='lazy';image.dataset.originalMaterial=name;hosts.append(image);}
    room.append(hosts);
  }
  function ownedStyle(node){if(!originalStyles.has(node))originalStyles.set(node,node.getAttribute('style'));return originalStyles.get(node);}
  function restore(node){const original=ownedStyle(node);if(original===null)node.removeAttribute('style');else node.setAttribute('style',original);}
  function assetSource(path,pointer){
    const pending=previewAssets[pointer];if(typeof pending==='string'&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(pending)&&pending.length<=14000000)return pending;
    return path?new URL('../../../'+path,document.baseURI).href:'';
  }
  function applyPart(node,spec,value){
    restore(node);node.dataset.uiPart=spec.key;
    if(value.x||value.y){if(!spec.overlay)node.style.setProperty('position','relative','important');node.style.setProperty('translate',(value.x||0)+'px '+(value.y||0)+'px','important');}
    if(value.width){node.style.setProperty('width',value.width+'px','important');node.style.setProperty('max-width',spec.gameplay?'100%':'calc(100vw - 24px)','important');}
    if(value.height)node.style.setProperty('height',value.height+'px','important');
    if(value.fontSize)node.style.setProperty('font-size',value.fontSize+'px','important');
    if(value.color)node.style.setProperty('color',value.color,'important');
    if(value.background)node.style.setProperty('background-color',value.background,'important');
    if(value.borderColor)node.style.setProperty('border-color',value.borderColor,'important');
    if(value.align)node.style.setProperty('text-align',value.align,'important');
    if(value.opacity!==undefined)node.style.setProperty('opacity',String(value.opacity),'important');
    const pointer='ui.presentation.parts.'+spec.key+'.image';
    let src=assetSource(value.image||'',pointer);
    if(spec.key==='cornerLeft'||spec.key==='cornerRight'){
      if(!src&&value.hidden!==true)src=new URL('../common/proposal/'+(spec.key==='cornerLeft'?'corner-left.webp':'corner-right.webp'),document.baseURI).href;
    }
    if(node.tagName==='IMG'){
      if(src&&node.src!==src)node.src=src;
      if(!src)node.removeAttribute('src');
      let autoHideHost=false;
      if(spec.key==='hostLeft'||spec.key==='hostRight'){
        const cornerKey=spec.key==='hostLeft'?'cornerLeft':'cornerRight';
        const cornerVal=ui.presentation?.parts?.[cornerKey]||{};
        const defaultOrig=spec.key==='hostLeft'?M.originals.penguin:M.originals.chicken;
        const untouchedHost=(!value.image||value.image===defaultOrig)&&!value.x&&!value.y&&!previewAssets[pointer];
        const cornerShowing=cornerVal.hidden!==true;
        if(untouchedHost&&cornerShowing)autoHideHost=true;
      }
      node.hidden=value.hidden===true||!src||autoHideHost;
    }
    else if(spec.imageReplace){node.classList.toggle('game-ui-custom-prop',!!src);let image=node.querySelector(':scope > .game-ui-prop-image');if(src){if(!image){image=make('img',undefined,'game-ui-prop-image');image.alt='';image.draggable=false;node.append(image);}if(image.getAttribute('src')!==src)image.setAttribute('src',src);}else image?.remove();}
    else if(src){node.style.setProperty('background-image','url("'+src+'")','important');node.style.setProperty('background-size',(value.imageSize||100)+'% 100%','important');node.style.setProperty('background-repeat','no-repeat','important');}
    if(spec.optional&&node.tagName!=='IMG')node.hidden=value.hidden===true;
    if((spec.text||spec.labelText)&&value.text!==undefined){
      const target=spec.labelText?node.querySelector('[data-ui-metric-label]'):node;
      if(target){if(!copyBases.has(target))copyBases.set(target,target.textContent);if(target.textContent!==value.text)target.textContent=value.text;}
    }else if(spec.text||spec.labelText){const target=spec.labelText?node.querySelector('[data-ui-metric-label]'):node;if(target&&copyBases.has(target)){target.textContent=copyBases.get(target);copyBases.delete(target);}}
  }
  function collect(){
    if(id==='spot-difference'){const title=document.getElementById('levelTitle'),match=title?.textContent.match(/Level\s+(\d+)/i);if(match)title.dataset.uiLevel=match[1];if(title?.dataset.uiLevel&&!ui.presentation?.parts?.title?.text){const label=(window.ShiGaiGameConfig?.entry()?.name||'找不同')+' · '+title.dataset.uiLevel;if(title.textContent!==label)title.textContent=label;}}
    const select=document.getElementById('levelSelect'),stats=room.querySelector('.stats');if(select?.options.length&&stats){let chip=document.getElementById('gameLevelReadout');if(!chip){const outer=make('div',undefined,'game-ui-metrics');outer.dataset.uiMetrics='';chip=make('span',undefined,'game-ui-metric');chip.id='gameLevelReadout';chip.dataset.uiMetric='level';const label=make('span','關卡');label.dataset.uiMetricLabel='';label.dataset.uiCopy='關卡';chip.append(label,make('strong'));stats.before(outer);outer.append(chip,stats);}const number=String(Math.max(1,select.selectedIndex+1))+' / '+select.options.length;if(chip.querySelector('strong').textContent!==number)chip.querySelector('strong').textContent=number;}
    for(const container of room.querySelectorAll('.stats,.readouts,.game-stats'))for(const node of container.children){if(node.dataset.uiMetric||!node.querySelector('strong'))continue;const text=node.textContent,key=/關卡/.test(text)?'level':/地雷|配對|密碼|找到/.test(text)?'progress':/時間|剩餘/.test(text)?'time':/翻牌|步數|交換/.test(text)?'moves':/分|擊中/.test(text)?'score':null;if(!key)continue;node.dataset.uiMetric=key;const small=node.querySelector('small');if(small)small.dataset.uiMetricLabel='';else{const first=[...node.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(first){const label=make('span',first.textContent);label.dataset.uiMetricLabel='';first.replaceWith(label);}}}
    const parts=M.parts(id);for(const spec of parts){const node=document.querySelector(spec.selector);if(node)nodes.set(spec.key,node);else nodes.delete(spec.key);}
    for(const[part,node]of nodes){if(!node.dataset.uiPart)node.dataset.uiPart=part;}
  }
  function svgSymbol(name){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'use');svg.setAttribute('viewBox','0 0 24 24');use.setAttribute('href',new URL('../common/game-ui-icons.svg#'+name,document.baseURI).href);svg.append(use);return svg;}
  function centerSymbolButton(node,symbolName,customText){
    if(customText!==undefined&&customText!=='')return;
    if(node.querySelector(':scope > img[src]'))return;
    let glyph=node.querySelector(':scope > .game-ui-glyph');
    if(!glyph){
      for(const child of [...node.childNodes]){
        if(child.nodeType===3)child.remove();
        else if(child.nodeType===1&&!child.classList.contains('sr-only')&&!child.id&&!child.matches('img'))child.hidden=true;
      }
      for(const fallback of node.querySelectorAll('.fallback-icon'))fallback.hidden=true;
      glyph=make('span',undefined,'game-ui-glyph');glyph.setAttribute('aria-hidden','true');glyph.append(svgSymbol(symbolName));
      node.prepend(glyph);
    }
  }
  function decorateIcon(node,spec,value){
    if(spec.key==='back'){centerSymbolButton(node,'back-arrow',value.text);return;}
    if(spec.key==='help'&&!value.iconImage&&!previewAssets['ui.presentation.parts.help.iconImage']){centerSymbolButton(node,'help-mark');return;}
    if(!spec.icon)return;if(spec.key==='question')node=node.querySelector('button')||node;let icon=node.querySelector(':scope > .game-ui-icon');const key=spec.key,labels=node.textContent||'';
    const symbols={options:'stack',start:'play',restart:'reset',next:'next',hint:'lens',undo:'undo',confirm:'key',question:'question',history:'history',copy:'copy',reveal:'eye',flag:'flag',metricLevel:'stack',metricScore:'star',metricTime:'clock',metricLives:'heart',metricMoves:'steps',metricProgress:id==='minesweeper'?'flag':id==='vault-memory'?'key':'star',metricHints:'lens'};
    const symbol=key==='pause'?(/繼續|resume/i.test(node.dataset.gameControlText||labels)?'play':'pause'):symbols[key];const pointer='ui.presentation.parts.'+key+'.iconImage',custom=previewAssets[pointer]||value.iconImage,source=custom?assetSource(value.iconImage||'',pointer):'';
    for(const fallback of node.querySelectorAll(':scope > span[aria-hidden=true]:not(.game-ui-icon)'))fallback.hidden=true;const originalIcon=node.querySelector(':scope > img.config-icon[src]');if(!source&&originalIcon?.getAttribute('src')){icon?.remove();return;}if(!source&&(value.iconImage===''||!symbol)){icon?.remove();return;}if(!node.title&&['question','history'].includes(key))node.title=key==='question'?'想問的事':'近期結果';
    if(!icon){icon=make('span',undefined,'game-ui-icon');icon.setAttribute('aria-hidden','true');node.prepend(icon);}
    if(key==='undo'){for(const child of [...node.childNodes]){if(child.nodeType===3&&/^\s*↶\s*/.test(child.textContent))child.textContent=child.textContent.replace(/^\s*↶\s*/,'');}}
    const mode=source?'image':'symbol:'+symbol;if(icon.dataset.iconMode!==mode){icon.replaceChildren();icon.dataset.iconMode=mode;if(source){const img=make('img');img.alt='';img.draggable=false;icon.append(img);}else{const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'use');svg.setAttribute('viewBox','0 0 24 24');use.setAttribute('href',new URL('../common/game-ui-icons.svg#'+symbol,document.baseURI).href);svg.append(use);icon.append(svg);}}
    if(source&&icon.firstElementChild.getAttribute('src')!==source)icon.firstElementChild.setAttribute('src',source);
    icon.style.width=value.iconSize?value.iconSize+'px':'';icon.style.height=value.iconSize?value.iconSize+'px':'';
  }
  function paint(){
    scheduled=false;collect();const presentation=ui.presentation||M.defaults();
    document.body.classList.toggle('game-presentation-active',presentation.enabled!==false);document.body.classList.add('game-managed');
    document.body.dataset.uiReady='true';document.body.dataset.gameUiStyle='storybook-v2';for(const key of ['backgroundImage','panelImage','buttonImage']){const src=assetSource('','ui.'+key);if(src)document.documentElement.style.setProperty('--game-'+key,'url("'+src+'")');}
    for(const node of room.querySelectorAll('[data-ui-copy]')){const key=node.dataset.uiCopy,replacement=ui.phrases?.[key]??key;if(node.textContent!==replacement)node.textContent=replacement;}
    for(const[part,node]of nodes){const spec=M.parts(id).find(x=>x.key===part),value=presentation.parts?.[part]||{};for(const target of spec.repeated?document.querySelectorAll(spec.selector):[node]){applyPart(target,spec,value);decorateIcon(target,spec,value);}}
    if(design){document.body.dataset.gameUiEditor=String(edit);report();drawSelection();}
    window.dispatchEvent(new Event('shigai:game-presentation-painted'));
  }
  function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(paint);}}
  function adopt(value){
    ui=value;ui.presentation=M.normalize(id,value.presentation);schedule();
  }
  function setControlText(node,label){if(!node)return;const changed=node.dataset.gameControlText!==label;if(changed)node.dataset.gameControlText=label;const text=ui.phrases?.[label]??label;if(node.textContent!==text)node.textContent=text;if(changed)schedule();}
  function setMetrics(container,items){
    if(!container)return;
    const signature=items.map(x=>x.key).join('|');
    if(container.dataset.uiMetrics!==signature){container.dataset.uiMetrics=signature;container.replaceChildren(...items.map(item=>{const node=make('span',undefined,'game-ui-metric'),label=make('span',item.label),value=make('strong');node.dataset.uiMetric=item.key;label.dataset.uiMetricLabel='';label.dataset.uiCopy=item.label;node.append(label,value);return node;}));schedule();}
    items.forEach((item,index)=>{const strong=container.children[index]?.querySelector('strong');if(strong&&strong.textContent!==String(item.value))strong.textContent=String(item.value);});
  }
  function report(){
    post('shigai:game-ui-ready',{parts:M.parts(id).filter(x=>nodes.has(x.key)).map(spec=>{const n=nodes.get(spec.key),r=n.getBoundingClientRect();return {key:spec.key,label:spec.label,visible:!!(r.width&&r.height)&&!n.hidden,width:r.width,height:r.height,text:spec.labelText?n.querySelector('[data-ui-metric-label]')?.textContent:n.textContent?.slice(0,100)};}),width:innerWidth,height:innerHeight});
  }
  function drawSelection(){
    if(!design)return;
    if(!overlay){overlay=make('div',undefined,'game-ui-selection');overlay.setAttribute('aria-hidden','true');selectedHandle=make('span',undefined,'game-ui-resize-handle');overlay.append(selectedHandle);document.body.append(overlay);}
    const node=nodes.get(selected),r=node?.getBoundingClientRect();
    overlay.hidden=!edit||!r||!r.width||!r.height||node.hidden;
    if(overlay.hidden)return;
    const layer=node.closest('dialog')||document.body;if(overlay.parentNode!==layer)layer.append(overlay);
    Object.assign(overlay.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  }
  function change(value){
    const previous=ui.presentation.parts[selected]||{};ui.presentation.parts[selected]={...previous,...value};paint();post('shigai:game-ui-change',{part:selected,value:ui.presentation.parts[selected]});
  }
  if(design){
    window.addEventListener('message',event=>{
      if(event.source!==parent||!['null',location.origin].includes(event.origin))return;
      const data=event.data;if(!data||data.channel!==channel||data.gameId!==id)return;
      try{
        if(data.type==='shigai:game-ui-apply'){
          const normalized=S.normalize(id,data.game.play,{publicProjection:true});previewAssets=data.previewAssets&&typeof data.previewAssets==='object'?data.previewAssets:{};
          window.ShiGaiGameConfig?.setDesignEntry({...data.game,play:normalized});adopt(normalized.ui);
        }else if(data.type==='shigai:game-ui-select'){if(M.parts(id).some(x=>x.key===data.part)){selected=data.part;drawSelection();}}
        else if(data.type==='shigai:game-ui-reveal'){const node=nodes.get(data.part);if(node){const target=node.closest('dialog');if(target)openDialog(target);const chooser=node.closest('#levelChooser');if(chooser)chooser.hidden=false;const result=node.closest('#result');if(result){result.hidden=false;document.getElementById('stage')?.classList.add('revealed');}requestAnimationFrame(()=>{selected=data.part;drawSelection();report();});}}
        else if(data.type==='shigai:game-ui-mode'){edit=data.edit!==false;document.body.dataset.gameUiEditor=String(edit);drawSelection();if(edit)window.dispatchEvent(new Event('shigai:navigation-open'));}
      }catch(error){post('shigai:game-ui-error',{message:error.message});}
    });
    document.addEventListener('pointerdown',event=>{
      if(!edit||event.target.closest('button')&&(/close/i.test(event.target.closest('button').id)||event.target.closest('button').textContent.trim()==='×'))return;
      let node=event.target.closest('[data-ui-part]');
      if(event.target===selectedHandle)node=nodes.get(selected);
      if(!node)return;
      event.preventDefault();event.stopImmediatePropagation();selected=node.dataset.uiPart;drawSelection();post('shigai:game-ui-selected',{part:selected});
      const value=ui.presentation.parts[selected]||{},r=node.getBoundingClientRect();
      activeDrag={id:event.pointerId,x:event.clientX,y:event.clientY,startX:value.x||0,startY:value.y||0,width:r.width,height:r.height,resize:event.target===selectedHandle};
      event.target.setPointerCapture?.(event.pointerId);
    },true);
    document.addEventListener('click',event=>{if(event.target.closest('button')&&(/close/i.test(event.target.closest('button').id)||event.target.closest('button').textContent.trim()==='×'))return;if(edit&&event.target.closest('main,[data-site-header]')){event.preventDefault();event.stopImmediatePropagation();}},true);
    document.addEventListener('pointermove',event=>{
      if(!activeDrag||activeDrag.id!==event.pointerId)return;event.preventDefault();event.stopImmediatePropagation();const dx=event.clientX-activeDrag.x,dy=event.clientY-activeDrag.y;
      if(activeDrag.resize)change({width:Math.max(28,Math.min(1600,Math.round(activeDrag.width+dx))),height:Math.max(28,Math.min(1600,Math.round(activeDrag.height+dy)))});
      else change({x:Math.max(-1200,Math.min(1200,Math.round(activeDrag.startX+dx))),y:Math.max(-1200,Math.min(1200,Math.round(activeDrag.startY+dy)))});
    },true);
    for(const name of ['pointerup','pointercancel'])document.addEventListener(name,()=>{activeDrag=null;},true);
    window.addEventListener('resize',()=>{drawSelection();report();});window.addEventListener('scroll',drawSelection,true);
  }
  arrange();
  const observer=new MutationObserver(records=>{if(records.some(record=>[...record.addedNodes,...record.removedNodes].some(n=>n.nodeType===1&&!n.classList?.contains('game-ui-selection'))))schedule();});
  observer.observe(room,{childList:true,subtree:true});
  window.addEventListener('shigai:game-config-ready',event=>{if(event.detail?.id===id)adopt(event.detail.ui);});
  window.ShiGaiGamePresentation=Object.freeze({setMetrics,setControlText,apply:adopt,parts:()=>[...nodes.keys()]});
  if(['goddess','spot-difference'].includes(id))window.ShiGaiGameConfig.load(id).catch(error=>{post('shigai:game-ui-error',{message:error.message});});
  const entry=window.ShiGaiGameConfig?.entry();if(entry?.play)adopt(S.normalize(id,entry.play,{publicProjection:true}).ui);else schedule();
  document.addEventListener('close',drawSelection,true);window.addEventListener('resize',drawSelection);
})();
