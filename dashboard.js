"use strict";
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],G=Growth;
const esc=x=>String(x??"").replace(/[&<>"']/g,k=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[k]));
const fmt=(n,unit="",prefix="")=>n==null?"无可算值":prefix+n.toLocaleString("zh-CN",{maximumFractionDigits:2,minimumFractionDigits:unit||n%1?2:0})+unit;
const cash=n=>fmt(n,"","¥"),pct=n=>fmt(n,"%"),diff=(n,u="%")=>n==null?"—":(n>0?"+":"")+fmt(n,u);
let state=G.sample(),series,current,mode=0,tab=0,dirty=false;
const message=t=>$("#notice").textContent=t;
function safe(fn){try{message("");fn()}catch(e){message(e.message)}}
function table(head,rows){
 return '<div class="scroll"><table><thead><tr>'+head.map(h=>"<th>"+esc(h)+"</th>").join("")+"</tr></thead><tbody>"+rows.map(r=>"<tr>"+r.map(x=>"<td>"+x+"</td>").join("")+"</tr>").join("")+"</tbody></table></div>";
}
function diagnosis(short){
 const rows=current.channels.map(r=>[esc(r.segment),'<b class="'+(r.loss>0?'bad':r.delta>0?'warn':'')+'">'+r.reason+'</b>',cash(r.spend),fmt(r.leads),fmt(r.won),pct(r.rate),cash(r.cac),'<span class="'+(r.delta>0?'bad':r.delta<0?'good':'')+'">'+diff(r.delta)+'</span>',cash(r.value),cash(r.old),diff(r.change," 个百分点"),fmt(r.roi,"×"),cash(r.amount)]);
 return '<div class="bar"><h2>渠道复查顺序</h2>'+(short?'<button id="go">预算试算 →</button>':'<div><button id="xlsx">导出 XLSX</button> <button id="csv">导出 CSV</button></div>')+'</div>'+table(["渠道","诊断","花费","线索","成交","转化率","单客成本","CAC 较上期","线索价值","上期 CAC","转化率变化","ROI","成交额"].slice(0,short?9:13),rows.map(r=>short?r.slice(0,9):r))+
 (short?"":"<p>按超过目标的花费从高到低排序，其次看成本涨幅。ROI 为成交额 ÷ 花费。变化按同渠道上期计算。</p>");
}
function render(){
 series=G.analyze(state);current=series.find(r=>r.period===state.period);
 const c=current,first=c.channels[0],weak=c.base.bottleneckStage;
 $("#period").innerHTML=series.map(x=>'<option>'+esc(x.period)+'</option>').join("");$("#period").value=c.period;
 $("#target").value=state.target;
 $("#goal").textContent="目标 "+cash(state.target);
 const card=(title,v,note,cl="")=>'<article><small>'+title+'</small><strong>'+esc(v)+'</strong><span class="'+cl+'">'+note+'</span></article>';
 $("#cards").innerHTML=card("整体转化率",pct(c.rate),"较上期 "+diff(c.change," 个百分点"),c.change>0?"good":c.change<0?"bad":"")+
 card("综合获客成本 CAC",cash(c.cac),c.won?"较上期 "+diff(c.delta):c.spend?"仅支出无成交":"暂无成交",c.cac>state.target||!c.won&&c.spend?"bad":c.delta<0?"good":"")+
 card("总成交额",cash(c.amount),"投入产出比 ROI　"+fmt(c.roi,"×"))+
 (first.loss>0||first.delta>0?card("优先复查",first.segment,first.reason+" · "+cash(first.cac),"bad"):card("薄弱环节",weak?.label??"暂无",pct(weak?.rate)));
 const stages=[["线索",c.leads],["已沟通",c.contacted,c.base.stageRates.contactRate],["已报价",c.quoted,c.base.stageRates.quoteRate],["已成交",c.won,c.base.stageRates.winRate]];
 $("#stages").innerHTML=stages.map(([t,n,r],i)=>'<div>'+t+' <b>'+fmt(n)+'</b><small>'+(i?pct(r):"人数")+'</small></div><div class="track"><i style="width:'+(c.leads?n/c.leads*100:0)+'%"></i></div>').join("")+'<aside>薄弱环节　'+esc(weak?.label??"暂无")+'　'+pct(weak?.rate)+'</aside>';
 $("#summary").innerHTML=diagnosis(true);$("#go").onclick=()=>switchTab(1);
 $("#details").innerHTML=diagnosis(false);
 $("#more").innerHTML="<h2>分组转化明细</h2>"+table(["渠道","沟通人数","沟通率","报价人数","报价率","成交率","客单价"],c.channels.map(r=>[esc(r.segment),r.contacted,pct(r.contactRate),r.quoted,pct(r.quoteRate),pct(r.winRate),cash(r.averageOrder)]))+'<footer><button id="copy">复制复盘</button></footer>';
 $("#copy").onclick=async()=>{try{await navigator.clipboard.writeText(Planning.formatFunnelBrief(c.base,"人民币","zh"));message("复盘已复制")}catch{message("未获得剪贴板权限")}};
 $("#xlsx").onclick=()=>report(false);$("#csv").onclick=()=>report(true);
 budget();draw();$("#paperGoal").textContent=$("#goal").textContent;draw(null,true);
}
function budget(){
 const rows=current.channels,options=rows.map((r,i)=>'<option value="'+i+'">'+esc(r.segment)+'</option>').join("");
 $("#budget").innerHTML='<h2>预算重配试算</h2><div class="calc">从 <select id="from">'+options+'</select> 转给 <select id="to">'+options+'</select><input type="range" id="move" value="25"><b id="result"></b></div><p>总预算不变，按双方当期每元花费的成交数估算净变化，未考虑新增流量成本变化。</p>';
 const best=rows.filter(r=>r!==rows[0]&&r.cac>0).sort((a,b)=>a.cac-b.cac)[0];
 $("#to").value=rows.indexOf(best||rows[0]);
 function update(){
 const p=+$("#move").value,t=G.simulate(rows[$("#from").value],rows[$("#to").value],p);
 $("#result").textContent=t?p+"%　"+cash(t.amount)+"　预计净增 "+diff(t.gain," 单"):"请选择不同渠道，转入方须有花费和成交";
 }
 $("#budget").oninput=update;update();
}
function switchTab(i){
 tab=i;all("section").forEach((s,j)=>s.hidden=i!==j);
 all("nav button").forEach((b,j)=>b.classList.toggle("active",i===j));
 $("h1").textContent=["增长仪表盘","渠道诊断","数据录入"][i];message("");if(!i)draw();
}
all("nav button").forEach((b,i)=>b.onclick=()=>switchTab(i));
$("#period").onchange=e=>{state.period=e.target.value;render()};
$("#target").onchange=e=>safe(()=>{const target=e.target.value;e.target.value=state.target;state=G.restore({...state,target});render()});
$("#print").onclick=()=>dirty?message("请先应用或撤销编辑"):window.print();
all(".switch button").forEach((b,i)=>b.onclick=()=>{mode=i;draw()});
const graph=$(".plot canvas"),tip=$("#tip");
function draw(pointer,paper=false){
 if(tab&&!paper)return;
 const canvas=paper?$("#paper canvas"):graph;
 const channelMode=!paper&&mode;
 tip.hidden=true;
 all(".switch button").forEach((b,i)=>b.classList.toggle("active",i===mode));
 const data=channelMode?current.channels:series.slice(0,series.indexOf(current)+1).slice(-8);
 const W=paper?700:canvas.clientWidth,H=paper?202:canvas.clientHeight,scale=paper?2:devicePixelRatio;
 canvas.width=W*scale;canvas.height=H*scale;
 const ctx=canvas.getContext("2d");ctx.scale(scale,scale);
 const left=42,right=W-43,top=14,bottom=H-36;
 const step=(right-left)/Math.max(1,data.length-1),x=i=>data.length===1?W/2:left+i*step;
 const maxC=Math.ceil(Math.max(state.target,...data.map(r=>r.cac))*1.13/4)*4;
 const maxR=Math.max(4,Math.ceil(Math.max(...data.map(r=>r.rate))*1.12/4)*4);
 const y=(n,max)=>bottom-(bottom-top)*n/max;
 function line(a,b,c,d,color,dash=[]){
 ctx.beginPath();ctx.setLineDash(dash);ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.strokeStyle=color;ctx.stroke();ctx.setLineDash([]);
 }
 function text(t,a,b,align="center",width=70){
 ctx.font="12px Segoe UI, Microsoft YaHei";ctx.textAlign=align;ctx.fillStyle="#657892";ctx.fillText(t,a,b,width);
 }
 for(let i=0;i<=4;i++){
 const yy=y(i,4);line(left,yy,right,yy,"#e6edf6");text(maxC*i/4,left-10,yy+4,"right",30);text(maxR*i/4+"%",right+10,yy+4,"left",32);
 }
 const goal=y(state.target,maxC);
 line(left,goal,right,goal,"#df5967",[6,5]);
 const skip=Math.max(1,Math.ceil((channelMode?65:47)/step));
 data.forEach((r,i)=>{if((data.length-1-i)%skip===0)text((channelMode?r.segment:r.period).slice(0,10),x(i),H-9)});
 let index=-1;
 if(pointer){
 index=Math.max(0,Math.min(data.length-1,Math.round((pointer.offsetX-left)/step)));
 const xx=x(index),yy=Math.min(bottom,Math.max(top,pointer.offsetY));
 line(xx,top,xx,bottom,"#849aba",[4,3]);line(left,yy,right,yy,"#849aba",[4,3]);
 const r=data[index];
 tip.innerHTML="<b>"+esc(channelMode?r.segment:r.period)+"</b>"+[["花费",cash(r.spend)],["线索 / 成交",r.leads+" / "+r.won],["转化率",pct(r.rate)],["较上期",diff(r.change," 个百分点")],["CAC",cash(r.cac)],["较上期",diff(r.delta)]].map(([k,v])=>"<div>"+k+"<b>"+v+"</b></div>").join("");
 tip.hidden=false;tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,xx>W/2?xx-tip.offsetWidth-14:xx+14))+"px";
 }
 for(const [key,max,color] of [["cac",maxC,"#2669ee"],["rate",maxR,"#8862dc"]]){
 ctx.lineWidth=2.7;ctx.lineJoin="round";ctx.beginPath();
 data.forEach((r,i)=>{if(r[key]!=null)ctx[i&&data[i-1][key]!=null?"lineTo":"moveTo"](x(i),y(r[key],max))});
 ctx.strokeStyle=color;ctx.stroke();
 if(key==="cac"&&data.every(r=>r.cac!=null)){
 ctx.lineTo(x(data.length-1),bottom);ctx.lineTo(x(0),bottom);
 const fill=ctx.createLinearGradient(0,top,0,bottom);fill.addColorStop(0,"#357cff2b");fill.addColorStop(1,"#357cff02");ctx.fillStyle=fill;ctx.fill();
 }
 data.forEach((r,i)=>{
 const alarm=key==="cac"&&r.cac>state.target;
 if(r[key]==null){
 if(key==="cac"&&r.spend)text("无成交",x(i),top, "center",Math.min(46,step));
 return;
 }
 ctx.beginPath();ctx.arc(x(i),y(r[key],max),i===index?6:alarm?5:4,0,Math.PI*2);
 ctx.fillStyle=alarm?"#db4252":"white";ctx.strokeStyle=alarm?"white":color;ctx.lineWidth=2;ctx.fill();ctx.stroke();
 });
 }
}
graph.onpointermove=graph.onpointerdown=e=>draw(e);graph.onpointerleave=()=>draw();
new ResizeObserver(()=>draw()).observe(graph);
const keys=Object.keys(G.columns),fields=Object.values(G.columns);
function addRow(row){
 const tr=$("#grid tbody").insertRow();
 tr.innerHTML=keys.map(k=>'<td><input aria-label="'+G.columns[k]+'" value="'+esc(row[k])+'"></td>').join("")+'<td><button>移除</button></td>';
 tr.querySelector("button").onclick=()=>{tr.remove();dirty=true};
}
function edit(){
 $("#grid").innerHTML="<thead><tr>"+fields.map(x=>"<th>"+x+"</th>").join("")+"<th></th></tr></thead><tbody></tbody>";
 state.rows.forEach(addRow);dirty=false;
}
$("#grid").oninput=()=>dirty=true;
$("#add").onclick=()=>{addRow({period:state.period});dirty=true;$("#grid tbody tr:last-child input").focus()};
$("#reset").onclick=edit;
function replace(data){
 state=G.restore(data);edit();render();switchTab(0);
}
$("#apply").onclick=()=>safe(()=>replace({...state,period:null,rows:all("#grid tbody tr").map(tr=>Object.fromEntries([...tr.querySelectorAll("input")].map((el,i)=>[keys[i],el.value])))}));
function download(name,content,type){
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
}
function workbook(name,rows,csv=false){
 if(csv)rows=rows.map(row=>row.map(x=>typeof x==="string"&&/^[=+@\-\t\r]/.test(x)?"'"+x:x));
 const sheet=XLSX.utils.aoa_to_sheet(rows);
 if(csv)return download(name+".csv","\ufeff"+XLSX.utils.sheet_to_csv(sheet),"text/csv;charset=utf-8");
 sheet["!cols"]=rows[0].map(()=>({wch:18}));
 const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,"渠道");XLSX.writeFile(book,name+".xlsx");
}
$("#template").onclick=()=>workbook("渠道录入",[fields,...state.rows.map(r=>keys.map(k=>r[k]??""))]);
function report(csv){
 workbook("渠道复查",[["顺序","周期","统计分组","诊断","目标 CAC","渠道花费","线索人数","已沟通人数","已报价人数","成交人数","成交金额","转化率 %","单客成本","上期 CAC","成本变化 %","上期转化率 %","变化百分点","线索价值","ROI","客单价","沟通率 %","报价率 %","成交率 %"],...current.channels.map((r,i)=>[i+1,r.period,r.segment,r.reason,state.target,r.spend,r.leads,r.contacted,r.quoted,r.won,r.amount,r.rate,r.cac,r.old,r.delta,r.prior,r.change,r.value,r.roi,r.averageOrder,r.contactRate,r.quoteRate,r.winRate].map(x=>x??"无可算值"))],csv);
}
$("#save").onclick=()=>dirty?message("请先应用或撤销编辑"):download("增长复盘.json",JSON.stringify(state,null,2),"application/json");
function pick(json){
 if(dirty)return message("请先应用或撤销编辑");
 const file=$("#file");file.accept=json?".json":".xlsx,.csv";file.value="";
 file.onchange=async()=>{
 const f=file.files[0];if(!f)return;
 try{
 if(json)return replace(JSON.parse(await f.text()));
 const book=XLSX.read(await f.arrayBuffer(),{type:"array",codepage:65001,raw:true,sheetRows:5002});
 const data=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{defval:""});
 const rows=data.map(r=>Object.fromEntries(keys.map(k=>[k,k==="period"?String(r["周期"]??""):r[G.columns[k]]??(k==="segment"?r["渠道"]:undefined)])));
 replace({...state,period:null,rows});
 }catch(e){message("未导入，原数据已保留。"+e.message)}
 };file.click();
}
$("#load").onclick=()=>pick(true);$("#import").onclick=()=>pick(false);
edit();render();switchTab(0);
