// Only intercept the preview's virtual asset URLs. Decryption stays in the requesting tab.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  const scope=self.registration.scope;
  if(!event.request.url.startsWith(scope) || event.request.method!=='GET')return;
  const name=decodeURIComponent(event.request.url.slice(scope.length).split('?')[0]);
  if(!name.startsWith('assets/') && name!=='mobile-design-spec.md')return;
  event.respondWith((async()=>{
    const client=event.clientId && await self.clients.get(event.clientId);
    if(!client || !client.url.startsWith(scope))return new Response(null,{status:401});
    const result=await new Promise(resolve=>{
      const channel=new MessageChannel();
      const timer=setTimeout(()=>{channel.port1.close();resolve(null)},90000);
      channel.port1.onmessage=e=>{clearTimeout(timer);channel.port1.close();resolve(e.data)};
      client.postMessage({file:name},[channel.port2]);
    });
    if(!result)return new Response(null,{status:404});
    const headers={'Content-Type':result.type,'Cache-Control':'private, no-store','Accept-Ranges':'bytes'};
    const data=result.data;
    const range=event.request.headers.get('Range')?.match(/^bytes=(\d+)-(\d*)$/);
    if(range){
      const start=Number(range[1]),end=range[2]?Math.min(+range[2],data.byteLength-1):data.byteLength-1;
      if(start>end)return new Response(null,{status:416});
      headers['Content-Range']='bytes '+start+'-'+end+'/'+data.byteLength;
      return new Response(data.slice(start,end+1),{status:206,headers});
    }
    return new Response(data,{headers});
  })());
});
