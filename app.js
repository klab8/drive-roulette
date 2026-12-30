"use strict";
const $=id=>document.getElementById(id),canvas=$("map"),ctx=canvas.getContext("2d");
const rad=Math.PI/180,TAU=2*Math.PI,earth=6371.0088;
for(const a of AREA){if(Object.hasOwn(UPDATED,a[1]))[a[2],a[3]]=UPDATED[a[1]]}
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
let city,geo,spots,picks=[],pool=[],low,range=60,cam={x:0,y:0,z:180},w,h,ring,ratio,mode='idle',hot=-1,labels=[],frame=0,tour,drawTime=0,az=0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t);
const fmt=x=>x.toFixed(1);
function random(n){
 const a=new Uint32Array(1),top=Math.floor(4294967296/n)*n;
 do crypto.getRandomValues(a);while(a[0]>=top);
 return a[0]%n
}
function shuffled(list){
 const a=list.slice();
 for(let i=a.length-1;i>0;i--){let n=random(i+1);[a[n],a[i]]=[a[i],a[n]]}
 return a
}
// Azimuthal equidistant projection centred on the selected municipality.
function projector(lon,lat){
 const s=Math.sin(lat*rad),c=Math.cos(lat*rad);
 return (x,y)=>{
 const dl=(x-lon)*rad,b=y*rad,cb=Math.cos(b);
 const u=cb*Math.sin(dl),v=c*Math.sin(b)-s*cb*Math.cos(dl);
 const len=Math.hypot(u,v),d=earth*Math.atan2(len,s*Math.sin(b)+c*cb*Math.cos(dl)),k=len?d/len:0;
 return {x:u*k,y:-v*k,d}
 }
}
function lines(rings,project){
 const p=new Path2D();let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(const r of rings){
  for(let j=0;j<r.length;j+=2){const {x,y}=project(r[j]/1e5,r[j+1]/1e5);if(j===0)p.moveTo(x,y);else p.lineTo(x,y);
   left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom)}
  p.closePath()
 }
 return {p,left,right,top,bottom}
}
function loadCity(){
 city=AREA[+$("city").value];
 const project=projector(city[2],city[3]),edge=lines(city[4],project);
 const land=lines(LAND,project),lake=lines(LAKE,project),all=new Path2D(),prefs=new Map();
 for(const [pr,,,,rings] of AREA){
  const m=lines(rings,project);all.addPath(m.p);
  if(!prefs.has(pr))prefs.set(pr,[]);prefs.get(pr).push(m);
 }
 geo={edge,land,lake,all,prefs,places:AREA.filter(a=>/^(和歌山|大阪|神戸|京都|大津|奈良|津|姫路|田辺|新宮|舞鶴|彦根|豊岡|伊勢|淡路|松阪|四日市|高野|高槻|西脇|福知山|長浜|白浜|串本|橋本|亀岡|甲賀|丹波|五條|熊野|岸和田|宇陀|十津川|御坊|伊賀|南あわじ|那智勝浦|天理|橿原|鈴鹿|海南)[市町村]$/.test(a[1])).map(a=>({...project(a[2],a[3]),n:a[1]})),locals:AREA.filter(a=>a!==city).map(a=>({...project(a[2],a[3]),n:a[1]})),biwa:project(136.097,35.275)};
 spots=POI.map(([n,lon,lat,i,kind])=>({...project(lon,lat),lon,lat,n,i,kind})).sort((a,b)=>b.d-a.d);
 update(true);focusCity(true)
}
function update(fresh=false){
 range=+$("radius").value;
 $("value").textContent=range;$("radius").style.setProperty("--pc",(range-5)/245*100+"%");
 $("radius").setAttribute("aria-valuetext",range+"キロメートル");
 for(const b of $("presets").children)b.setAttribute("aria-pressed",String(+b.textContent===range));
 const within=spots.filter(a=>a.d<=range&&a.d>=range*.8);
 const near=within.filter(a=>a.d>=.9*range);
 low=near.length>=6?.9:.8;
 pool=low===.9?near:within;
 choose(false);
 if(!fresh){mode="range";tour=null;invalidate()}
}
function choose(reshuffle){
 const old=reshuffle?picks:[],next=[];
 for(const group of [pool.filter(p=>p.d>=.9*range),pool.filter(p=>p.d<.9*range)]){
  const batch=shuffled(group);
  for(const sep of [.34,.15,0,-1]){
   for(const p of batch){
    if(next.length>=6)break;
    if((sep===-1||!old.includes(p))&&!next.includes(p)&&next.every(q=>Math.hypot(q.x-p.x,q.y-p.y)>=range*sep))next.push(p)
   }
  }
 }
 picks=next.sort((a,b)=>Math.atan2(a.x,-a.y)-Math.atan2(b.x,-b.y));hot=-1;
 const list=$("list");list.replaceChildren();
 $("count").textContent=picks.length+"件";
 $("zone").textContent=fmt(low*range)+"〜"+range+" km 圏の"+pool.length+"件から "+picks.length+"件を選出";
 $("spinText").textContent=picks.length>1?"行き先を決める":picks.length?"候補を見る":"この範囲に候補なし";
 if(!picks.length){
  const a=spots.find(x=>x.d<=250&&x.d>=5);
  const nearby=spots.filter(x=>x.d>=4&&x.d<=250).sort((a,b)=>Math.abs(a.d-range)-Math.abs(b.d-range))[0]||a;
  const to=Math.max(5,Math.ceil(nearby.d));
  const p=document.createElement("p");p.textContent="円のふちに登録スポットがありません。半径を変えてみてね。";
  const b=document.createElement("button");b.textContent=to+" km で探す";b.onclick=()=>setRange(to);list.append(p,b);
  $("zone").textContent="候補なし。"+to+" km 付近にスポットがあります。"
 }
 picks.forEach((p,i)=>{
  const b=document.createElement("button");b.className="spot";
  const index=document.createElement("b"),group=document.createElement("div"),sub=document.createElement("small"),dist=document.createElement("strong");
  index.textContent=i+1;sub.textContent=AREA[p.i][1]+" · "+p.kind;
  group.append(p.n,sub);dist.textContent=fmt(p.d)+" km";b.append(index,group,dist);
  b.onclick=()=>show(i,false);b.onpointerenter=()=>{if(mode==="idle"){hot=i;invalidate()}};
  b.onpointerleave=()=>{if(mode==="idle"){hot=-1;invalidate()}};
  list.append(b)
 });
 sync();invalidate()
}
function sync(){
 const busy=mode==="spin";
 for(const el of document.querySelectorAll("main button,main select,main input,#list button,#shuffle"))el.disabled=busy;
 $("spin").disabled=busy||!picks.length;$("shuffle").disabled=busy||pool.length<=picks.length;
 $("plus").disabled=busy||range===250;$("minus").disabled=busy||range===5;
}
function setRange(n){if(mode==="spin")return;$("radius").value=clamp(n,5,250);update()}
function populate(pref,first=false){
 const options=AREA.map((a,i)=>[a,i]).filter(([a])=>a[0]===pref);
 $("city").replaceChildren(...options.map(([a,i])=>new Option(a[1],i)));
 if(first)$("city").value=AREA.findIndex(a=>a[1]==="和歌山市");
 loadCity()
}
function invalidate(){if(!frame)frame=requestAnimationFrame(paint)}
function resize(){
 w=canvas.clientWidth;h=canvas.clientHeight;ratio=Math.min(devicePixelRatio||1,2);
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);ring=Math.min(w,h)*.389;invalidate()
}
function flight(a,b,t){
 t=ease(clamp(t,0,1));return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:Math.exp(mix(Math.log(a.z),Math.log(b.z),t))}
}
function focusCity(start){
 if(mode==="spin")return;
 const e=geo.edge;
 const close={x:(e.left+e.right)/2,y:(e.top+e.bottom)/2,z:Math.max((e.right-e.left)*ring/w,(e.bottom-e.top)*ring/h,1)*1.34};
 const far={x:0,y:0,z:Math.max(175,range,close.z*2.5)};
 if(!start&&cam.z<close.z*1.15)cam=far;
 tour={start:performance.now(),from:start?far:cam,close};mode="city";sync();invalidate()
}
function paint(t){
 frame=0;const dt=clamp(t-drawTime,5,60);drawTime=t;
 const base={x:0,y:0,z:range},quiet=reduced.matches;
 let glow=.4,alpha=1;
 if(mode==="city"){
  const u=quiet?2700:t-tour.start;
  if(u<900){cam=flight(tour.from,tour.close,u/900);alpha=0;glow=u/900}
  else if(u<1610){cam=tour.close;glow=.68+.32*Math.cos((u-900)/113);alpha=0}
  else if(u<2600){alpha=(u-1610)/990;cam=flight(tour.close,base,alpha);glow=1-.6*alpha}
  else {mode="idle";cam=base}
 }else if(mode==="range"){
  const f=quiet?1:1-Math.exp(-dt/82);
  cam={x:cam.x*(1-f),y:cam.y*(1-f),z:mix(cam.z,range,f)};
  if(Math.abs(cam.z-range)+Math.abs(cam.x)+Math.abs(cam.y)<.014){cam=base;mode="idle"}
 }else if(mode==="spin"){
  cam=base;
  const u=quiet?1:clamp((t-tour.start)/3200,0,1);
  az=tour.end*(1-(1-u)**2.1);
  hot=u===1?tour.i:picks.reduce((k,p,i)=>Math.cos(Math.atan2(p.x,-p.y)-az)>Math.cos(Math.atan2(picks[k].x,-picks[k].y)-az)?i:k,0);
  [...$("list").children].forEach((b,i)=>b.classList.toggle("active",i===hot));
  if(u===1&&(quiet||t-tour.start>3660)){mode="idle";sync();show(hot,true)}
 }else cam=base;
 const active=mode==="city"&&alpha<.35;
 $("badge").textContent=active?city[1]+" の境界":mode==="spin"?"抽選中…":city[1]+"  ·  半径 "+range+" km";
 renderMap(glow,alpha);
 if(mode!=="idle")invalidate()
}
function drawPath(p,fill,color,width){
 if(fill){ctx.fillStyle=fill;ctx.fill(p,"evenodd")}
 if(color){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(p)}
}
function circle(x,y,r,fill,color,width=1){
 ctx.beginPath();ctx.arc(x,y,r,0,TAU);
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(color){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
}
function line(x,y,u,v,col,th=1){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.strokeStyle=col;ctx.lineWidth=th;ctx.stroke()
}
function label(s,x,y,color,size=13,bold=600){
 ctx.font=bold+" "+size+"px system-ui,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.lineJoin="round";ctx.lineWidth=3;ctx.strokeStyle="#121212ea";ctx.strokeText(s,x,y);ctx.fillStyle=color;ctx.fillText(s,x,y)
}
function renderMap(glow,alpha){
 const zoom=mode==="city"?mix(1,.78+.26*Math.sqrt(range/250),alpha):.78+.26*Math.sqrt(range/250);
 const z=ring*zoom/cam.z,cx=w/2-cam.x*z,cy=h/2-cam.y*z,r=range*z;
 const sea="#171717",gold="#cefa43",mint="#ffffff",mini=w<480;
 ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle=sea;ctx.fillRect(0,0,w,h);
 ctx.save();ctx.translate(cx,cy);ctx.scale(z,z);
 drawPath(geo.land.p,"#292929","#383838",.9/z);
 drawPath(geo.all,"#414141","#626262",.8/z);
 drawPath(geo.lake.p,sea,"#707070",.9/z);
 ctx.restore();
 const step=[.1,.2,.5,1,2,5,10,20,50,100,200].filter(i=>i*z<=w*.17).pop()||.1;
 $("scale").textContent=step+" km";$("scale").style.width=step*z+"px";
 const gap=step*z;
 if(gap>6){for(let x=cx%gap;x<w;x+=gap)line(x,0,x,h,"#ffffff0c");for(let y=cy%gap;y<h;y+=gap)line(0,y,w,y,"#ffffff0c")}
 ctx.save();ctx.translate(cx,cy);ctx.scale(z,z);
 ctx.shadowColor=mint;ctx.shadowBlur=5+12*glow;
 drawPath(geo.edge.p,"rgba(206,250,67,"+(.16+glow*.2)+")",gold,(1.6+glow*1.7)/z);
 ctx.shadowBlur=4;drawPath(geo.edge.p,null,"#cefa43",1.3/z);
 ctx.restore();
 ctx.save();ctx.globalAlpha=alpha;
 if(alpha>.001){
  circle(cx,cy,r,"#ffffff0a");
  circle(cx,cy,r*(1+low)/2,null,"#cefa4328",r*(1-low));
  ctx.setLineDash([4,6]);circle(cx,cy,r*low,null,"#cefa4388");circle(cx,cy,r*.5,null,"#eeeeee55");ctx.setLineDash([]);
  ctx.shadowColor=gold;ctx.shadowBlur=6;circle(cx,cy,r,null,gold,1.7);ctx.shadowBlur=0;
  for(let a=0;a<72;a++){const d=a*TAU/72,x=Math.cos(d),y=Math.sin(d),l=a%6?3:7;line(cx+r*x,cy+r*y,cx+(r+l)*x,cy+(r+l)*y,"#cefa438c")}
  for(const p of pool)circle(cx+p.x*z,cy+p.y*z,1.9,"#cefa43a8")
 }
 ctx.restore();
 const offset=mini?12:15;
 labels=[];
 if(alpha>.01&&r<Math.max(w,h)*.64)for(const [i,p] of picks.entries()){
  const x=cx+p.x*z,y=cy+p.y*z;
  let u=x,v=y;
  for(let j=0;j<150;j++){
   const a=j*2.4,s=j?Math.sqrt(j)*5:0;
   u=clamp(x+Math.sin(a)*s,offset+4,w-offset-4);v=clamp(y+Math.cos(a)*s,offset+4,h-offset-4);
   if(labels.every(o=>Math.hypot(o.u-u,o.v-v)>offset*2+3)&&!(v<50&&(u<150||u>w-40))&&!(v>h-55&&u>w-150))break
  }
  labels.push({x,y,u,v,i})
 }
 const used=[[cx,cy+12,55],[75,22,80],[w-78,h-32,80],...labels.map(o=>[o.u,o.v,20])];
 for(const p of [...geo.places,...(cam.z<42?geo.locals:[])]){
  if(p.n===city[1])continue;
  const x=cx+p.x*z,y=cy+p.y*z,l=p.n.length*6;
  if(x<l+4||x>w-l-4||y<38||y>h-44||used.some(([u,v,b])=>Math.abs(u-x)<b+l+6&&Math.abs(v-y)<24))continue;
  used.push([x,y,l]);label(p.n,x,y,"#dddddd",mini?11:12,500)
 }
 if(mode==="spin"){
  const a=az-Math.PI/2;
  if(ctx.createConicGradient){const grd=ctx.createConicGradient(a,cx,cy);grd.addColorStop(0,"#cefa4300");grd.addColorStop(.8,"#cefa4300");grd.addColorStop(1,"#cefa439a");circle(cx,cy,r,grd)}
  line(cx,cy,cx+r*Math.cos(a),cy+r*Math.sin(a),mint,2.5)
 }
 const px=clamp(cx,36,w-36),py=clamp(cy+23,45,h-30);
 circle(cx,cy,10,"#cefa4329",mint,1);circle(cx,cy,5,"#fff","#181818",1.5);label(city[1],px,py,"#ffffff",14,800);
 ctx.save();ctx.globalAlpha=alpha;
 for(const {x,y,u,v,i} of labels){
  if(Math.hypot(u-x,v-y)>offset){line(x,y,u,v,gold,1.5);circle(x,y,3,gold)}
  if(i===hot){ctx.shadowColor=mint;ctx.shadowBlur=16;circle(u,v,offset+6,null,mint,2)}
  circle(u,v,offset+(i===hot?2:0),i===hot?mint:gold,"#181818",2);ctx.shadowBlur=0;
  ctx.font="bold "+(mini?13:15)+"px Arial";ctx.textBaseline="middle";ctx.textAlign="center";ctx.fillStyle="#111111";ctx.fillText(i+1,u,v+1)
 }
 ctx.restore()
}
function spin(){
 if(!picks.length||mode==="spin")return;
 const i=random(picks.length),p=picks[i];
 if(picks.length===1){show(0,false);return}
 mode="spin";tour={i,start:performance.now(),end:TAU*4+Math.atan2(p.x,-p.y)};
 $("spinText").textContent="抽選中…";sync();invalidate();
 const box=canvas.getBoundingClientRect();
 if(box.top<0||box.bottom>innerHeight)$("stage").scrollIntoView({block:"center",behavior:reduced.matches?"instant":"smooth"})
}
function show(i,won){
 if(mode==="spin"||$("result").open)return;
 mode="idle";hot=i;const p=picks[i],a=AREA[p.i];
 $("type").textContent=(won?"今回の行き先":"候補 "+(i+1))+"  /  "+p.kind;
 $("meta").textContent=a[0]+" "+a[1];
 $("dest").textContent=p.n;
 $("measure").textContent=city[1]+"から直線 "+fmt(p.d)+" km";
 const search="https://www.google.com/maps/search/?api=1&query=";
 $("openMap").href=search+encodeURIComponent(p.lat+","+p.lon);
 $("openDetails").href=search+encodeURIComponent([a[0],a[1],p.n].join(" "));
 $("again").hidden=picks.length<2;$("again").textContent=won?"もう一度抽選する":"この候補一覧で抽選する";
 $("result").showModal();invalidate()
}
$("result").onclose=()=>{if(mode==="spin")return;hot=-1;for(const b of $("list").children)b.classList.remove("active");invalidate()};
$("again").onclick=()=>{$("result").close();spin()};
$("help").onclick=()=>$("info").showModal();
for(const b of document.querySelectorAll(".x"))b.onclick=()=>b.closest("dialog").close();
function hit(e){
 const rect=canvas.getBoundingClientRect();
 return labels.find(p=>Math.hypot(p.u-e.clientX+rect.left,p.v-e.clientY+rect.top)<=19)
}
canvas.onclick=e=>{const a=hit(e);if(a)show(a.i,false)};
canvas.onpointermove=e=>canvas.style.cursor=hit(e)?"pointer":"default";
$("spin").onclick=spin;$("shuffle").onclick=()=>choose(true);
$("focusCity").onclick=()=>focusCity(false);
$("pref").replaceChildren(...["和歌山県","大阪府","奈良県","京都府","兵庫県","滋賀県","三重県"].map(a=>new Option(a,a)));
$("pref").onchange=()=>populate($("pref").value);$("city").onchange=loadCity;
$("radius").oninput=()=>update();
$("minus").onclick=()=>setRange(range-1);$("plus").onclick=()=>setRange(range+1);
for(const b of $("presets").children)b.onclick=()=>setRange(+b.textContent);
resize();populate($("pref").value,true);new ResizeObserver(resize).observe(canvas)

// KLAB8 public links. No input or result is included in a share URL.
;(()=>{
 const host=document.querySelector('footer');
 if(!host)return;
 const url='https://klab8.github.io/drive-roulette/';
 const name=document.title.split(/[｜|]/)[0].trim();
 const make=(tag,label,parent)=>{
  const el=document.createElement(tag);
  el.textContent=label;
  if(tag==='button')el.type='button';
  parent.append(el);return el
 };
 const open=make('button','URLを共有',host);
 open.className='kl-share';open.setAttribute('aria-haspopup','dialog');
 const box=make('dialog','',document.body);
 box.id='kl-links';box.setAttribute('aria-labelledby','kl-title');
 const close=make('button','閉じる',box);close.onclick=()=>box.close();
 make('h2','公開URLを共有',box).id='kl-title';
 make('p','入力内容や結果は共有されません。',box);
 const field=make('input','',box);field.readOnly=true;field.value=url;field.setAttribute('aria-label','公開URL');
 const row=make('div','',box);
 const copy=make('button','コピー',row);
 for(const [label,prefix] of [['X','https://twitter.com/intent/tweet?url='],['LINE','https://social-plugins.line.me/lineit/share?url=']]){
  const a=make('a',label,row);a.href=prefix+encodeURIComponent(url);a.target='_blank';a.rel='noopener noreferrer'
 }
 const status=make('p','',box);status.setAttribute('role','status');
 copy.onclick=async()=>{try{await navigator.clipboard.writeText(url);status.textContent='コピーしました。'}catch{field.select();status.textContent='選択したURLをコピーしてください。'}};
 const show=()=>{status.textContent='';box.showModal()};
 open.onclick=show;
 const canvas=make('canvas','',box);canvas.width=1080;canvas.height=600;
 canvas.setAttribute('role','img');
 const download=make('button','結果画像を保存',box);
 const read=id=>document.getElementById(id)?.textContent.trim()||'';
 const preview=()=>{
  const value=read('dest');
  canvas.hidden=download.hidden=!value;if(!value)return;
  canvas.setAttribute('aria-label',name+' '+value);
  const g=canvas.getContext('2d');
  g.fillStyle='#141614';g.fillRect(0,0,1080,600);
  g.fillStyle='#d4ff40';g.fillRect(64,62,15,52);g.font='bold 54px sans-serif';g.fillText('KLAB8',99,110);
  g.fillStyle='white';g.font='bold 46px sans-serif';g.fillText(name,64,232,950);
  g.fillStyle='#d4ff40';g.font='bold 88px sans-serif';g.fillText(value,64,367,948);
  g.fillStyle='white';g.font='34px sans-serif';g.fillText(url,64,524,950)
 };
 download.onclick=()=>canvas.toBlob(blob=>{
  if(!blob){status.textContent='画像を作成できませんでした。';return}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='KLAB8-result.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 });
 open.onclick=()=>{preview();show()};

})();
