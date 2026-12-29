// One clean canonical URL for each existing public detail route. No data fetch or tracking.
(function(){
 'use strict';
 const script=document.currentScript,root=new URL('../../',script.src);
 // Test, candidate, local and alternate hosts retain their existing isolation.
 if(root.origin!=='https://shi-gai.com'||root.pathname!=='/website/')return;
 const page=window.ShiGaiRoutes?.page()||location.pathname.slice(root.pathname.length);
 if(!['work.html','journal.html'].includes(page))return;
 const setCanonical=id=>{
  if(page==='work.html'&&!/^SG-\d{6}$/.test(id||''))return;
  const canonical=new URL(page,root);
  if(/^SG-\d{6}$/.test(id||''))canonical.searchParams.set('id',id);
  let link=document.head.querySelector('link[rel="canonical"]');
  if(!link){link=document.createElement('link');link.rel='canonical';document.head.append(link);}
  link.href=window.ShiGaiRoutes?.href(canonical.href)||canonical.href;
 };
 window.ShiGaiSeo=Object.freeze({work:id=>{if(page==='work.html')setCanonical(id);}});
 setCanonical(new URLSearchParams(location.search).get('id'));
})();
