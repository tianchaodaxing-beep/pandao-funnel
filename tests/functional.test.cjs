const test=require('node:test');const assert=require('node:assert/strict');const P=require('../planning.js');
const row={segment:'一',leads:100,contacted:60,quoted:30,won:12,amount:36000};
test("阶段人数和转化率核对",()=>{const r=P.funnel([row,{segment:'二',leads:80,contacted:40,quoted:20,won:8,amount:24000}]);assert.deepEqual([r.totals.leads,r.totals.contacted,r.totals.quoted,r.totals.won,r.totals.amount,r.totals.overallRate,r.totals.averageOrder],[180,100,50,20,60000,11.11,3000]);});
test("总体转化按人数合计",()=>{const r=P.funnel([{...row,won:10},{segment:'二',leads:10,contacted:10,quoted:10,won:8,amount:800}]);assert.equal(r.totals.overallRate,16.36);});
test("全零人数不伪造转化率",()=>{const r=P.funnel([{...row,leads:0,contacted:0,quoted:0,won:0,amount:0}]);assert.equal(r.totals.overallRate,null);assert.equal(r.details[0].winRate,null);assert.equal(r.totals.averageOrder,null);});
test("全部成交得到百分之百",()=>{const r=P.funnel([{...row,leads:10,contacted:10,quoted:10,won:10}]);assert.equal(r.totals.overallRate,100);});
test("沟通人数超过线索被拒绝",()=>{assert.throws(()=>P.funnel([{...row,contacted:101}]),/逐级不增/);});
test("报价人数超过沟通被拒绝",()=>{assert.throws(()=>P.funnel([{...row,quoted:61}]),/逐级不增/);});
test("成交人数超过报价被拒绝",()=>{assert.throws(()=>P.funnel([{...row,won:31}]),/逐级不增/);});
test("小数人数被拒绝",()=>{assert.throws(()=>P.funnel([{...row,won:1.5}]),/整数/);});
test("无成交但有金额被拒绝",()=>{assert.throws(()=>P.funnel([{...row,won:0}]),/金额须为0/);});
test("重复分组被拒绝",()=>{assert.throws(()=>P.funnel([row,row]),/重复/);});
test("负成交金额被拒绝",()=>{assert.throws(()=>P.funnel([{...row,amount:-1}]));});
test("缺失阶段人数被拒绝",()=>{assert.throws(()=>P.funnel([{...row,quoted:''}]),/请填写/);});

const fs = require("node:fs"), path = require("node:path"), crypto = require("node:crypto");
const rootDir = path.join(__dirname, "..");
const readFile = (f) => fs.readFileSync(path.join(rootDir, f), "utf8");
const PANDA_SHA = "fd8d593e7527d7b0e12e492ad7e389a3257b41caca16b1ee7453a062fd3971b2";

test("v1.1.0 版本与许可信息", () => {
  assert.equal(JSON.parse(readFile("package.json")).version, "1.1.0");
  const license = readFile("LICENSE");
  assert.match(license, /Personal & Non-Commercial License/);
  assert.match(license, /tianchaodaxing@gmail\.com/);
  const ui = readFile("ui.js");
  assert.match(ui, /个人与非商用免费/);
  assert.match(ui, /mailto:tianchaodaxing@gmail\.com/);
});

test("3D 熊猫内联且与官定原图一致", () => {
  const panda = require("../panda.js");
  const bytes = Buffer.from(panda.dataUri.replace(/^data:image\/png;base64,/, ""), "base64");
  assert.equal(crypto.createHash("sha256").update(bytes).digest("hex"), PANDA_SHA);
  assert.equal(panda.sha256, PANDA_SHA);
});

test("零远程资源引用", () => {
  const remote = /(?:<script[^>]+src|<link[^>]+href|<img[^>]+src)\s*=\s*["']https?:|url\(\s*["']?https?:|@import|fonts\.googleapis|cdn\./i;
  for (const f of ["index.html", "style.css", "extended.css", "ui.js", "editor.js", "app.js", "core.js", "planning.js", "i18n.js", "panda.js"])
    assert.ok(!remote.test(readFile(f)), f + " 含远程资源引用");
});

test("A4 打印样式", () => {
  const css = readFile("style.css");
  assert.match(css, /@media print/);
  assert.match(css, /@page\s*\{\s*size:\s*A4/);
  assert.match(css, /print-color-adjust:\s*exact/);
});

test("瓶颈环节自动识别", () => {
  const v = P.funnelAnalysis([{ segment: "一", leads: 100, contacted: 60, quoted: 18, won: 12, amount: 36000 }]);
  assert.equal(v.bottleneckStage.key, "quoteRate");
  assert.equal(v.bottleneckStage.rate, 30);
  assert.equal(v.stageRates.contactRate, 60);
  assert.equal(v.stageRates.winRate, 66.67);
});

test("分组客单价与每条线索价值", () => {
  const v = P.funnelAnalysis([{ segment: "一", leads: 100, contacted: 60, quoted: 30, won: 12, amount: 36000 }]);
  assert.equal(v.details[0].averageOrder, 3000);
  assert.equal(v.details[0].valuePerLead, 360);
  const zero = P.funnelAnalysis([{ segment: "二", leads: 50, contacted: 20, quoted: 10, won: 0, amount: 0 }]);
  assert.equal(zero.details[0].averageOrder, null);
  assert.equal(zero.tone, "loss");
});

test("最佳渠道按每条线索价值排序", () => {
  const v = P.funnelAnalysis([
    { segment: "甲", leads: 100, contacted: 50, quoted: 20, won: 10, amount: 10000 },
    { segment: "乙", leads: 50, contacted: 40, quoted: 20, won: 10, amount: 20000 },
  ]);
  assert.equal(v.bestChannel.segment, "乙");
  assert.equal(v.bestChannel.valuePerLead, 400);
});

test("整体转化率偏低时提示偏薄", () => {
  const thin = P.funnelAnalysis([{ segment: "一", leads: 1000, contacted: 100, quoted: 40, won: 20, amount: 20000 }]);
  assert.equal(thin.tone, "thin");
  const healthy = P.funnelAnalysis([{ segment: "一", leads: 100, contacted: 80, quoted: 60, won: 40, amount: 40000 }]);
  assert.equal(healthy.tone, "healthy");
});

test("复盘话术包含成交金额、客单价与最弱环节", () => {
  const v = P.funnelAnalysis([{ segment: "一", leads: 100, contacted: 60, quoted: 18, won: 12, amount: 36000 }]);
  const text = P.formatFunnelBrief(v, "人民币");
  assert.match(text, /36000\.00/);
  assert.match(text, /3000\.00/);
  assert.match(text, /报价转化率/);
  assert.match(P.formatFunnelBrief(v, "CNY", "en"), /Bottleneck: Quote rate/);
});
