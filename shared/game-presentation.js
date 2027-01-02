(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ShiGaiGamePresentationModel=factory();})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const ids=Object.freeze(['goddess','spot-difference','memory','minesweeper','catch','puzzle','sokoban','breakout','magnifier','palette','missing','rotation','vault-memory','fate-book','fate-draw']);
  const originals=Object.freeze({penguin:'assets/characters/images/penguin-1787844397632.jpg',chicken:'assets/characters/images/chicken-1787844445027.jpg'});
  const theme=Object.freeze({background:'#fff9ed',paper:'#fffdf6',ink:'#493527',accent:'#79b8e8',fontFamily:'sans',fontSize:16,titleSize:30,mobileTitleSize:23,buttonRadius:22,contentWidth:1120});
  const phrases=Object.freeze(Object.fromEntries(['按「開始」挑戰','關卡選擇','重新開始','返回遊戲室','玩法說明','關卡與設定','關卡','設定','關閉','重玩','重玩本關','下一關 →','下一題 →','開始','開始挑戰','暫停','繼續','繼續遊戲','繼續挑戰','提示','看更多提示','查看原圖','收起原圖','再看一次','我記好了','翻格','插旗','再試一次','再挑戰一次','重新挑戰','查看畫面','查看卡牌','查看棋盤','查看答案','配對','翻牌','時間','剩餘地雷','關卡','分數','總分','生命','步數','交換','到位','推動','目標','磚塊','擊中','已還原','記憶進度','剩餘','密碼','選取符號','確認密碼 →','清除','開始記憶','重來','再翻一頁','再抽一支','複製這次結果','清空','本次翻閱與抽籤','想問的事','近期結果'].map(x=>[x,x])));
  const p=(key,label,selector,extra={})=>({key,label,selector,...extra});
  function parts(id){
    if(!ids.includes(id))return [];
    const all=[
      p('decoration','紙面與邊角裝飾','[data-ui-decoration]',{optional:true,overlay:true}),
      p('cardBack','共用牌背框','.card-back',{repeated:true}),p('cardFace','共用卡面框','.card-front',{repeated:true}),
      p('title','遊戲標題','[data-ui-title]',{text:true}),
      p('back','返回按鈕','[data-ui-back]',{text:true}),
      p('help','說明按鈕','#gameHelpButton,#help',{states:['玩法說明']}),
      p('options','關卡／設定按鈕','#gameOptionsButton,#openLevels',{states:['關卡','設定']}),
      p('metrics','狀態指標列','[data-ui-metrics],.stats,.readouts,.game-stats'),
      p('stage','遊戲主區','[data-ui-stage]',{gameplay:true}),
      p('controls','主要操作列','[data-ui-controls]'),
      p('status','狀態說明','#gameStatus,#status,#feedback'),
      p('hostLeft','左側角色原圖','#gameHostLeft',{image:true,optional:true}),
      p('hostRight','右側角色原圖','#gameHostRight',{image:true,optional:true}),
      p('cornerLeft','左下角裝飾圖形','#gameCornerLeft',{image:true,optional:true}),
      p('cornerRight','右下角裝飾圖形','#gameCornerRight',{image:true,optional:true}),
      p('start','開始按鈕','#startButton,#start,#startGame,#draw',{states:['開始','開始挑戰','開始記憶','再翻一頁','再抽一支']}),
      p('pause','暫停／繼續按鈕','#pauseButton,#pause',{states:['暫停','繼續','繼續遊戲','繼續挑戰']}),
      p('restart','重玩按鈕','#restartButton,#restart,#reset,#gameLegacyRestart',{states:['重玩','重玩本關','重新挑戰','重來','重新開始']}),
      p('next','下一關按鈕','#nextButton,#nextLevel,#continueGame,#resultNext',{states:['下一關 →','下一題 →']}),
      p('hint','提示／原圖按鈕','#hintButton',{states:['提示','看更多提示','查看原圖','收起原圖']}),
      p('touch','觸控方向鍵','#gameControls,#keypad'),
      p('choices','作答選項','#choices,#symbols'),
      p('helpPanel','玩法說明視窗','#gameHelp,#gameUiHelp,#helpDialog'),
      p('optionsPanel','關卡／設定視窗','#gameOptions,.level-chooser-card'),
      p('questionPanel','問題輸入視窗','#gameUiQuestion'),
      p('historyPanel','近期紀錄視窗','#gameUiHistory'),
      p('result','結果面板','#resultDialog,.completion-card,#result,#helpDialog'),
      p('resultTitle','結果標題','#resultTitle,#completeTitle'),
      p('resultText','結果說明','#resultText,#completeMessage'),
      p('propArt','書本／籤筒道具',id==='fate-draw'?'.draw-art':'.book-art',{imageReplace:true}),p('propTitle','道具上的文字',id==='fate-draw'?'.jar b':'#coverName',{text:true}),
      p('modebar','玩法／操作模式','.mode-bar,#modes'),
      p('reveal','揭開模式','#revealMode',{states:['翻格']}),
      p('flag','插旗模式','#flagMode',{states:['插旗']}),
      p('undo','退一步按鈕','#undoButton',{states:['↶ 退一步']}),
      p('confirm','確認密碼按鈕','#submit',{states:['確認密碼 →']}),
      p('question','想問的事','#gameQuestionControl',{states:['想問的事']}),
      p('history','近期結果按鈕','#gameHistoryButton',{states:['近期結果']}),
      p('reference','原圖參考','#reference,#hintArea'),
      p('choiceArea','觀察／題目圖片','#artStage,.clue-frame'),
      p('copy','複製結果按鈕','#copy',{states:['複製這次結果']})
    ];
    for(const [key,label]of [['level','關卡'],['score','分數'],['time','時間'],['lives','生命'],['moves','步數'],['progress','進度'],['hints','提示']])all.push(p('metric'+key[0].toUpperCase()+key.slice(1),label+'指標','[data-ui-metric="'+key+'"]',{labelText:true}));
    const iconKeys=new Set(['options','start','pause','restart','next','hint','undo','confirm','question','history','copy','reveal','flag']);for(const spec of all){if(iconKeys.has(spec.key)||spec.labelText)spec.icon=true;if(id==='memory'&&spec.key==='metricMoves'||['catch','breakout'].includes(id)&&spec.key==='metricTime')spec.optional=true;}
    if(id==='goddess')return all.filter(x=>['decoration','title','back','help','helpPanel','stage','restart','hostLeft','hostRight','cornerLeft','cornerRight','controls','status'].includes(x.key));
    return all;
  }
  const numeric=Object.freeze({x:[-1200,1200,0],y:[-1200,1200,0],width:[0,1600,0],height:[0,1600,0],fontSize:[0,96,0],opacity:[.1,1,1],imageSize:[10,300,100]});
  function number(value,key){const[min,max,fallback]=numeric[key];if(value===undefined)return fallback;if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw Error('介面'+key+'需介於'+min+'～'+max);return Math.round(value*100)/100;}
  function color(value){if(value===undefined||value==='')return '';if(typeof value!=='string'||!/^#[0-9a-f]{6}$/i.test(value))throw Error('介面顏色需為六位色碼');return value;}
  function managed(value){if(value===undefined||value==='')return '';if(typeof value!=='string'||value.length>500||!/^assets\/[A-Za-z0-9_./-]+\.(?:png|jpe?g|webp|gif|svg)$/i.test(value)||value.split('/').some(x=>!x||x==='.'||x==='..'))throw Error('介面圖片需為專案管理素材');return value;}
  function defaults(){return {version:1,enabled:true,parts:{hostLeft:{image:originals.penguin,width:56,height:56},hostRight:{image:originals.chicken,width:56,height:56}}};}
  function normalize(id,source){
    if(!ids.includes(id))return undefined;
    if(source===undefined)source=defaults();
    if(!source||source.version!==1||source.enabled!==undefined&&typeof source.enabled!=='boolean')throw Error('遊戲介面設定版本不正確');
    const known=new Map(parts(id).map(x=>[x.key,x])),result={version:1,enabled:source.enabled!==false,parts:{}};
    if(source.parts!==undefined&&(!source.parts||typeof source.parts!=='object'||Array.isArray(source.parts)||Object.keys(source.parts).length>60))throw Error('介面區塊設定不正確');
    for(const[key,value]of Object.entries(source.parts||{})){
      const spec=known.get(key);if(!spec||!value||typeof value!=='object'||Array.isArray(value))throw Error('不支援的介面區塊：'+key);
      const item={};for(const field of Object.keys(numeric))if(value[field]!==undefined)item[field]=number(value[field],field);
      for(const field of ['color','background','borderColor'])if(value[field]!==undefined)item[field]=color(value[field]);
      if(value.align!==undefined){if(!['left','center','right'].includes(value.align))throw Error('文字對齊選項不正確');item.align=value.align;}
      if(value.hidden!==undefined){if(typeof value.hidden!=='boolean'||value.hidden&&!spec.optional)throw Error('必要操作不能隱藏');item.hidden=value.hidden;}
      if(value.image!==undefined)item.image=managed(value.image);
      if(value.iconImage!==undefined){if(!spec.icon)throw Error('此區塊不支援圖示');item.iconImage=managed(value.iconImage);}if(value.iconSize!==undefined){if(!spec.icon||typeof value.iconSize!=='number'||!Number.isFinite(value.iconSize)||value.iconSize<12||value.iconSize>80)throw Error('圖示大小需介於12～80');item.iconSize=value.iconSize;}
      if(value.text!==undefined){if(!(spec.text||spec.labelText)||typeof value.text!=='string'||value.text.length>2000)throw Error('此區塊需使用狀態文字設定，或文字超過上限');item.text=value.text;}
      result.parts[key]=item;
    }
    const secondary=id==='memory'?'metricMoves':['catch','breakout'].includes(id)?'metricTime':'';if(secondary&&!Object.hasOwn(result.parts,secondary))result.parts[secondary]={hidden:true};
    return result;
  }
  function mediaFields(id){return parts(id).flatMap(x=>[...(!x.gameplay&&x.key!=='status'?[['ui.presentation.parts.'+x.key+'.image',x.label+'圖片']]:[]),...(x.icon?[['ui.presentation.parts.'+x.key+'.iconImage',x.label+'圖示']]:[])]);}
  function assets(presentation){return Object.values(presentation?.parts||{}).flatMap(x=>[x?.image,x?.iconImage]).filter(Boolean).map(managed);}
  function themeFor(id){return {...theme,...(id==='vault-memory'?{contentWidth:800}:{})};}
  function stockTheme(id,value){
    if(!ids.includes(id))return false;
    const t=value||{};
    return (t.background==='#efe5d3'&&t.paper==='#fff9ed'&&t.ink==='#382b24'&&t.accent==='#3d6357')||
      (id.startsWith('fate-')&&t.background==='#f7f9fc'&&t.paper==='#ffffff'&&t.ink==='#333333'&&t.accent==='#79b8e8')||
      (id==='vault-memory'&&t.background==='#111f25'&&t.paper==='#304449'&&t.ink==='#f1e5c8'&&t.accent==='#dfc18a');
  }
  return Object.freeze({version:1,ids,originals,theme,themeFor,phrases,parts,numeric,normalize,defaults,mediaFields,assets,stockTheme});
});
