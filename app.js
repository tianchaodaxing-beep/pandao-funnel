(function () {
  "use strict";
  const U = Pandao, E = ToolEditor, P = Planning;
  const lang = () => (PandaoLang && PandaoLang.language === "en" ? "en" : "zh");
  const percent = (n) => (n === null || n === undefined ? "—" : n.toFixed(2) + "%");
  const money = (n) => (n === null || n === undefined ? "—" : U.money(n));

  const columns = [
    { label: "统计分组", key: "segment" },
    { label: "线索人数", key: "leads", type: "number", default: 0 },
    { label: "已沟通人数", key: "contacted", type: "number", default: 0 },
    { label: "已报价人数", key: "quoted", type: "number", default: 0 },
    { label: "成交人数", key: "won", type: "number", default: 0 },
    { label: "成交金额", key: "amount", type: "number", default: 0 },
  ];

  const examples = [
    { segment: "演示服务业务", leads: 100, contacted: 60, quoted: 30, won: 12, amount: 36000 },
    { segment: "演示贸易业务", leads: 80, contacted: 40, quoted: 20, won: 8, amount: 24000 },
  ];

  const presets = [
    {
      id: "b2b-usd",
      label: "B2B 展会与邮件",
      parameters: { currency: "美元" },
      rows: [
        { segment: "展会线索", leads: 120, contacted: 84, quoted: 42, won: 14, amount: 98000 },
        { segment: "邮件开发", leads: 260, contacted: 96, quoted: 31, won: 7, amount: 31500 },
        { segment: "官网询盘", leads: 90, contacted: 63, quoted: 27, won: 9, amount: 54000 },
      ],
    },
    {
      id: "korea-krw",
      label: "韩国 Kakao 与线下",
      parameters: { currency: "韩元" },
      rows: [
        { segment: "Kakao 咨询", leads: 180, contacted: 126, quoted: 54, won: 18, amount: 27000000 },
        { segment: "Naver 搜索", leads: 140, contacted: 84, quoted: 35, won: 11, amount: 16500000 },
        { segment: "线下门店", leads: 60, contacted: 48, quoted: 30, won: 15, amount: 22500000 },
      ],
    },
    {
      id: "agency-cny",
      label: "代运营服务线",
      parameters: { currency: "人民币" },
      rows: [
        { segment: "店铺代运营", leads: 70, contacted: 52, quoted: 28, won: 11, amount: 88000 },
        { segment: "视觉设计", leads: 110, contacted: 66, quoted: 22, won: 6, amount: 27000 },
        { segment: "广告投放", leads: 85, contacted: 68, quoted: 34, won: 13, amount: 104000 },
      ],
    },
  ];

  const compute = (rows) => P.funnelAnalysis(rows);

  const exportRows = (v, p) =>
    v.details.map((r) => ({
      币种: p.currency,
      统计分组: r.segment,
      线索人数: r.leads,
      已沟通人数: r.contacted,
      已报价人数: r.quoted,
      成交人数: r.won,
      成交金额: r.amount,
      "沟通转化率（%）": r.contactRate ?? "",
      "报价转化率（%）": r.quoteRate ?? "",
      "成交转化率（%）": r.winRate ?? "",
      "整体转化率（%）": r.overallRate ?? "",
      客单价: r.averageOrder ?? "",
      每条线索价值: r.valuePerLead ?? "",
    }));

  function funnelFigure(v) {
    const ns = "http://www.w3.org/2000/svg";
    const stages = [
      ["线索", v.totals.leads, "blue"],
      ["已沟通", v.totals.contacted, "violet"],
      ["已报价", v.totals.quoted, "gold"],
      ["已成交", v.totals.won, "green"],
    ];
    const rates = [v.stageRates.contactRate, v.stageRates.quoteRate, v.stageRates.winRate];
    const width = 640, maxWidth = 560, rowHeight = 46, gap = 24, top = 10;
    const height = top + stages.length * rowHeight + (stages.length - 1) * gap + 12;
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.setAttribute("class", "funnel-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "客户转化漏斗");
    const base = Math.max(1, v.totals.leads);
    stages.forEach(([label, count, tone], i) => {
      const w = Math.max(96, (maxWidth * count) / base);
      const x = (width - w) / 2, y = top + i * (rowHeight + gap);
      const rect = document.createElementNS(ns, "rect");
      rect.setAttribute("x", String(x));
      rect.setAttribute("y", String(y));
      rect.setAttribute("width", String(w));
      rect.setAttribute("height", String(rowHeight));
      rect.setAttribute("rx", "12");
      rect.setAttribute("class", "funnel-stage tone-" + tone);
      const text = document.createElementNS(ns, "text");
      text.setAttribute("x", String(width / 2));
      text.setAttribute("y", String(y + rowHeight / 2 + 5));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("class", "funnel-label");
      const labelNode = document.createElementNS(ns, "tspan");
      labelNode.textContent = label;
      const countNode = document.createElementNS(ns, "tspan");
      countNode.textContent = " " + count;
      text.append(labelNode, countNode);
      svg.append(rect, text);
      if (i < stages.length - 1) {
        const rate = document.createElementNS(ns, "text");
        rate.setAttribute("x", String(width / 2));
        rate.setAttribute("y", String(y + rowHeight + gap / 2 + 4));
        rate.setAttribute("text-anchor", "middle");
        rate.setAttribute("class", "funnel-rate");
        rate.textContent = "↓ " + (rates[i] === null || rates[i] === undefined ? "—" : rates[i].toFixed(2) + "%");
        svg.append(rate);
      }
    });
    const figure = U.h("div", { class: "funnel-figure" });
    figure.append(svg);
    return figure;
  }

  function summary(v, p) {
    return U.line([
      ["成交金额", [U.money(v.totals.amount), " ", p.currency]],
      ["平均客单价", money(v.totals.averageOrder)],
      ["整体转化率", percent(v.totals.overallRate)],
      ["最弱环节", v.bottleneckStage ? [v.bottleneckStage.label, " ", percent(v.bottleneckStage.rate)] : "—"],
    ]);
  }

  function hud(v, p) {
    return {
      primary: {
        label: "总成交金额",
        value: U.money(v.totals.amount),
        unit: p.currency,
        tone: v.tone,
        badge: v.tone === "healthy" ? "转化健康" : v.tone === "thin" ? "转化偏薄" : "暂无成交",
        note: ["成交", " ", String(v.totals.won), " ", "人", " / ", "线索", " ", String(v.totals.leads), " ", "人"],
        aux: [
          { label: "平均客单价", value: money(v.totals.averageOrder) },
          { label: "整体转化率", value: percent(v.totals.overallRate) },
        ],
      },
      aux: [
        {
          label: "最弱环节",
          value: v.bottleneckStage ? v.bottleneckStage.label : "—",
          note: v.bottleneckStage ? ["转化率", " ", percent(v.bottleneckStage.rate)] : "暂无可比较的环节",
        },
        {
          label: "最佳渠道",
          value: v.bestChannel ? v.bestChannel.segment : "—",
          note: v.bestChannel ? ["每条线索", " ", U.money(v.bestChannel.valuePerLead), " ", p.currency] : "暂无成交金额",
        },
      ],
      dial: { label: "整体转化率", percent: v.totals.overallRate || 0, tone: v.tone, decimals: 2 },
      radar: {
        label: "RADAR // 各阶段留存分布",
        segments: [
          { label: "线索", value: v.totals.leads, tone: "blue" },
          { label: "已沟通", value: v.totals.contacted, tone: "violet" },
          { label: "已报价", value: v.totals.quoted, tone: "gold" },
          { label: "已成交", value: v.totals.won, tone: "green" },
        ],
      },
    };
  }

  E.workbench({
    key: "funnel",
    title: "客户转化分析器",
    icon: "▽",
    category: "PANDAO // AI 转化雷达",
    description: "按同一统计范围录入客户阶段人数，比较转化率、客单价与每条线索价值。",
    repo: "https://github.com/tianchaodaxing-beep/pandao-funnel",
    inputTitle: "客户阶段资料",
    outputTitle: "客户转化",
    columns,
    examples,
    presets,
    parameters: [["币种", "currency", "人民币"]],
    calculateLabel: "分析客户转化",
    exportLabel: "导出转化分析",
    copyLabel: "复制复盘话术",
    compute,
    export: exportRows,
    copy: (v, p) => P.formatFunnelBrief(v, p.currency, lang()),
    hud,
    view: (v, p) => [
      summary(v, p),
      funnelFigure(v),
      E.heading("分组比较"),
      E.table([
        { label: "分组", key: "segment" },
        { label: "线索", key: "leads", number: true },
        { label: "已沟通", key: "contacted", number: true },
        { label: "已报价", key: "quoted", number: true },
        { label: "成交", key: "won", number: true },
        { label: "沟通转化率", value: (r) => percent(r.contactRate), number: true },
        { label: "报价转化率", value: (r) => percent(r.quoteRate), number: true },
        { label: "成交转化率", value: (r) => percent(r.winRate), number: true },
        { label: "整体转化率", value: (r) => percent(r.overallRate), number: true },
        { label: "客单价", value: (r) => money(r.averageOrder), number: true },
        { label: "每条线索价值", value: (r) => money(r.valuePerLead), number: true },
        { label: "成交金额", value: (r) => U.money(r.amount), number: true },
      ], v.details),
    ],
  });
})();
