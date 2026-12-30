const test=require("node:test"),a=require("node:assert/strict"),G=require("../growth");
const row={period:"一",segment:"搜索",leads:100,contacted:65,quoted:28,won:10,amount:3600,spend:600};
const run=(...rows)=>G.analyze(G.restore({version:2,target:100,rows})).at(-1);
test("CAC、ROI、线索价值",()=>{const t=run(row);a.deepEqual([t.cac,t.roi,t.channels[0].value],[60,6,36])});
test("零成交与零投入分开",()=>{const t=run({...row,amount:0,won:0});a.equal(t.cac,null);a.equal(t.channels[0].reason,"仅支出无成交");a.equal(run({...row,spend:0}).roi,null);a.equal(t.roi,0)});
test("前一周期及显式同期覆盖",()=>{const t={...row,period:"二",spend:900};a.equal(run(row,t).delta,50);a.equal(run(row,{...t,prevSpend:600,prevLeads:100,prevWon:5}).change,5);a.equal(run(row).delta,null)});
test("超额支出优先，再看恶化",()=>{const t=run(row,{...row,segment:"乙",prevWon:10,prevLeads:100,prevSpend:300},{...row,segment:"丙",spend:1200});a.deepEqual(t.channels.map(r=>r.segment),["丙","乙","搜索"]);a.equal(t.cac,80)});
test("JSON 回读及无效数据拒绝",()=>{const s=G.sample();a.deepEqual(G.restore(JSON.parse(JSON.stringify(s))),s);a.throws(()=>run(row,row));a.throws(()=>run({...row,spend:""}));a.throws(()=>run({...row,prevSpend:200}));a.throws(()=>G.restore({...s,version:1}))});
test("挪移净成交扣除原渠道损失",()=>a.deepEqual(G.simulate({spend:1000,won:10},{spend:1000,won:20},20),{amount:200,gain:2}));
