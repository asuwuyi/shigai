// Production navigation aliases. Test/local documents retain their existing routes.
(function(root,factory){
 'use strict';
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root?.document)return;
 const doc=root.document,script=doc.currentScript,website=new URL('../../',script.src);
 if(website.href!=='https://shi-gai.com/website/'||root.parent!==root)return;
 const href=value=>api.href(value,doc.baseURI,root.location.href);
 const page=value=>{const url=new URL(value||root.location.href,doc.baseURI);return url.origin===website.origin?api.page(url.pathname):'';};
 root.ShiGaiRoutes=Object.freeze({href,page});
 const baseElement=doc.querySelector('base[data-shigai-route-base]');if(baseElement)baseElement.href=doc.baseURI;
 const initial=href(root.location.href);
 if(initial!==root.location.href)root.history.replaceState(root.history.state,'',initial);
 const rewrite=anchor=>{const raw=anchor.getAttribute('href');if(raw===null||anchor.hasAttribute('download'))return;const next=href(raw);if(next!==raw)anchor.setAttribute('href',next);};
 const scan=node=>{if(node.nodeType!==1)return;if(node.matches('a[href]'))rewrite(node);node.querySelectorAll('a[href]').forEach(rewrite);};
 scan(doc.documentElement);
 const observer=new MutationObserver(changes=>{for(const change of changes){if(change.type==='attributes')rewrite(change.target);else change.addedNodes.forEach(scan);}});
 observer.observe(doc.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
 doc.addEventListener('click',event=>{const anchor=event.target.closest?.('a[href]');if(anchor)rewrite(anchor);},{capture:true});
})(typeof window==='object'?window:null,function(){
 'use strict';
 const pages=Object.freeze({'index.html':'','works.html':'works','work.html':'work','journal.html':'journal','characters.html':'characters','character.html':'character','about.html':'about','games.html':'games','tools.html':'tools'});
 function destination(pathname){
  if(pathname==='/'||pathname==='/index.html'||pathname==='/website/'||pathname==='/website/index.html')return '/';
  const source=pathname.replace(/^\/website\//,'');
  if(pathname.startsWith('/website/')&&Object.hasOwn(pages,source))return '/'+pages[source]+'/';
  const game=/^\/website\/((?:games|tools)\/[a-z0-9-]+)\/(?:index\.html)?$/.exec(pathname);if(game)return '/'+game[1]+'/';
  for(const short of Object.values(pages).filter(Boolean))if(pathname==='/'+short||pathname==='/'+short+'/'||pathname==='/'+short+'/index.html')return '/'+short+'/';
  return null;
 }
 function page(pathname){
  const target=destination(pathname);if(target!==null){for(const [original,short]of Object.entries(pages))if(target===(short?'/'+short+'/':'/'))return original;}
  const game=/^\/(?:website\/)?((?:games|tools)\/[a-z0-9-]+)\/(?:index\.html)?$/.exec(pathname);return game?game[1]+'/index.html':'';
 }
 function href(value,base,current=base){
  if(typeof value!=="string"||!value)return value;
  let url;try{url=new URL(/^[?#]/.test(String(value))?value:String(value),/^[?#]/.test(String(value))?current:base);}catch{return value;}
  if(url.origin!=='https://shi-gai.com')return value;
  const target=destination(url.pathname);if(target===null)return value;
  url.pathname=target;return url.href;
 }
 return Object.freeze({pages,destination,page,href});
});
