(function(root){
"use strict";
const P=typeof module==="object"?require("./planning.js"):root.Planning;
const columns={period:"周期",segment:"统计分组",leads:"线索人数",contacted:"已沟通人数",quoted:"已报价人数",won:"成交人数",amount:"成交金额",spend:"渠道花费",prevSpend:"上期花费",prevLeads:"上期线索",prevWon:"上期成交"};
function num(x,integer=false){
 if(!["number","string"].includes(typeof x)||!String(x).trim()||!Number.isFinite(+x)||+x<0||+x>1e10||(integer?!Number.isInteger(+x):Math.abs(+x*100-Math.round(+x*100))>.0001))throw Error("请检查花费、目标和上期人数，金额最多两位小数");
 return +x;
}
function label(x){
 if(typeof x!=="string"||!x.trim()||x.length>50)throw Error("请填写周期和分组（最多 50 字）");
 return x.trim();
}
const div=(x,y)=>y?x/y:null;
function compare(r,p){
 const cac=div(r.spend,r.won),rate=div(r.won*100,r.leads);
 const old=p?div(p.spend,p.won):null,prior=p?div(p.won*100,p.leads):null;
 return {...r,cac,rate,roi:div(r.amount,r.spend),value:div(r.amount,r.leads),old,prior,
 delta:old&&cac!=null?(cac/old-1)*100:null,change:rate!=null&&prior!=null?rate-prior:null};
}
function restore(data){
 if(data?.version!==2||!Array.isArray(data.rows)||!data.rows.length||data.rows.length>5000)throw Error("需要 1 至 5000 行有效数据");
 const target=num(data.target);if(!target)throw Error("目标必须大于 0");
 const groups=new Map(),rows=[];
 for(const raw of data.rows){
 const period=label(raw.period),segment=label(raw.segment);
 const [v]=P.funnel([raw]).details;
 const row={period,segment,spend:num(raw.spend)};
 if(raw.leads>1e9||raw.amount>1e10)throw Error("人数或金额超出范围");
 for(const k of ["leads","contacted","quoted","won","amount"])row[k]=v[k];
 const prev=["prevSpend","prevLeads","prevWon"];
 if(prev.some(k=>String(raw[k]??"").trim())){
 for(const k of prev)row[k]=num(raw[k],k!=="prevSpend");
 if(row.prevWon>row.prevLeads)throw Error("上期成交不能超过线索");
 }
 rows.push(row);
 if(!groups.has(period))groups.set(period,[]);
 groups.get(period).push(row);
 }
 for(const g of groups.values())P.funnel(g);
 return {version:2,target,rows,period:groups.has(data.period)?data.period:rows.at(-1).period};
}
function analyze(data){
 const groups=new Map();
 for(const r of data.rows){
 if(!groups.has(r.period))groups.set(r.period,[]);
 groups.get(r.period).push(r);
 }
 const series=[];let last=new Map();
 for(const [period,rows] of groups){
 const base=P.funnelAnalysis(rows),previous=[];
 const channels=rows.map((r,i)=>{
 const p=r.prevSpend!=null?{spend:r.prevSpend,won:r.prevWon,leads:r.prevLeads}:last.get(r.segment);
 if(p)previous.push(p);
 const c=compare({...base.details[i],...r},p);
 c.loss=(Math.round(c.spend*100)-c.won*Math.round(data.target*100))/100;
 c.reason=!c.won&&c.spend?"仅支出无成交":c.loss>0?"成本超标":c.delta>0?"成本上升":c.cac==null?"无可算值":"达标";
 return c;
 });
 const sum=(list,k)=>list.reduce((s,x)=>s+Math.round(x[k]*100),0)/100;
 const prev=previous.length===rows.length?{spend:sum(previous,"spend"),leads:sum(previous,"leads"),won:sum(previous,"won")}:null;
 const total=compare({...base.totals,period,spend:sum(rows,"spend")},prev);
 channels.sort((a,b)=>Math.max(0,b.loss)-Math.max(0,a.loss)||Math.max(0,b.delta??0)-Math.max(0,a.delta??0)||b.spend-a.spend);
 series.push({...total,channels,base});
 last=new Map(rows.map(r=>[r.segment,r]));
 }
 return series;
}
function simulate(a,b,pct){
 if(!a.spend||!b.spend||!b.won||a===b||pct<0||pct>100)return null;
 const amount=Math.round(a.spend*pct)/100;
 return {amount,gain:amount*(b.won/b.spend-a.won/a.spend)};
}
function sample(){
 const rows=[];
 const sets=[["搜索广告",[17,19,21,20,22,24,23,27],300],["内容推荐",[11,15,14,13,19,16,20,22],240],["社交广告",[12,9,11,8,10,12,9,8],210],["合作引流",[8,10,9,12,14,10,16,15],150]];
 [96,87,104,119,91,108,88,76].forEach((cost,i)=>{
 sets.forEach(([segment,w,l],j)=>{
 const won=w[i],leads=l+10*(i%3);
 const spend=[.32,.19,.34,.15][j]*cost*sets.reduce((s,x)=>s+x[1][i],0);
 rows.push({period:["10/07","10/14","10/21","10/28","11/04","11/11","11/18","11/25"][i],segment,leads,contacted:Math.round(leads*.68),quoted:Math.round(leads*.35),won,amount:won*(380+40*j),spend:+spend.toFixed(2)});
 });
 });
 return restore({version:2,target:100,rows});
}
const api={restore,analyze,simulate,sample,columns};
if(typeof module==="object")module.exports=api;else root.Growth=api;
})(globalThis);
