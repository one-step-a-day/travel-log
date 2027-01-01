// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/**
 * 旅行日志 2.0 主题层：深蓝做框、纸面做纸。
 *
 * 这一层追加在既有 REPORT_STYLE / REPORT_CARD_STYLE 之后，只负责把页面
 * 外观换成「官方概念稿」的视觉体系；对话框、走势、关注栏与明细面板沿用
 * 既有样式与脚本。所有规则都带 .rpt-v2 / body.rpt-v2 前缀，覆盖旧样式
 * 里带 !important 的声明，且不回改旧表，避免影响未升级的产物。
 */

/** 2.0 主题样式表（裸 CSS，由 build.ts 包进 <style id="rpt-v2">）。 */
export const REPORT_THEME_STYLE = `
/* ── 场景底：夜色提瓦特（深蓝青 + 金辉 + 星点） ───────────────────── */
body.rpt-v2{
  margin:0;padding:30px 20px 64px!important;min-height:100vh;color:#463828;
  font-family:var(--f);font-synthesis-weight:none;letter-spacing:.01em;-webkit-font-smoothing:antialiased;
  background-color:#1B2B3A!important;
  background-image:
    radial-gradient(circle at 22% 28%,rgba(255,246,220,.55) 0 1px,transparent 1.8px),
    radial-gradient(circle at 68% 14%,rgba(255,246,220,.4) 0 1px,transparent 1.9px),
    radial-gradient(circle at 42% 62%,rgba(255,246,220,.32) 0 1px,transparent 1.7px),
    radial-gradient(circle at 84% 74%,rgba(255,246,220,.42) 0 1px,transparent 1.9px),
    radial-gradient(900px 520px at 10% -6%,rgba(74,136,156,.42),transparent 65%),
    radial-gradient(1100px 720px at 90% 2%,rgba(206,166,92,.26),transparent 62%),
    radial-gradient(920px 760px at 50% 108%,rgba(18,40,46,.9),transparent 70%),
    linear-gradient(180deg,#22384A 0%,#1C2E3D 46%,#172632 100%)!important;
  background-size:420px 380px,560px 460px,480px 520px,640px 500px,auto,auto,auto,auto!important;
  background-repeat:repeat,repeat,repeat,repeat,no-repeat,no-repeat,no-repeat,no-repeat!important;
  background-attachment:fixed!important;
}
body.rpt-v2 .wrap{max-width:1220px!important;margin:0 auto!important;position:relative}
body.rpt-v2 .wrap::before,body.rpt-v2 .wrap::after{display:none!important}

/* ── 封面名片：深蓝名片框内放动态页头场景 ─────────────────────────── */
body.rpt-v2 .hero{
  position:relative!important;display:block!important;height:500px!important;margin:0!important;padding:0!important;
  border-radius:18px!important;overflow:hidden!important;isolation:isolate;background-color:#15264D!important;
  background-size:cover!important;background-position:center!important;
  border:0!important;
  box-shadow:0 26px 60px rgba(4,11,20,.56)!important;
  align-items:stretch!important;justify-content:flex-start!important;
}
body.rpt-v2 .hero .hscene{
  position:absolute!important;inset:0!important;width:100%!important;height:100%!important;border-radius:0!important;
  object-fit:cover!important;z-index:0!important;pointer-events:none;user-select:none;display:block!important;background:transparent!important;
}
body.rpt-v2 .hero::before{
  content:"";position:absolute;inset:0;z-index:1;border-radius:0;pointer-events:none;border:0!important;background:
    radial-gradient(640px 320px at 0% 0%,rgba(14,25,55,.97) 0%,rgba(14,25,55,.90) 36%,rgba(14,25,55,.55) 64%,rgba(14,25,55,0) 88%),
    radial-gradient(420px 220px at 12% 18%,rgba(72,104,170,.30),transparent 75%),
    linear-gradient(0deg,rgba(13,23,46,.45) 0%,rgba(13,23,46,0) 20%)!important;
}
body.rpt-v2 .hero::after{display:none!important}
body.rpt-v2 .hero .hframe{display:none!important}
body.rpt-v2 .hero .masthead{
  position:relative;z-index:5;display:block!important;align-items:flex-start!important;justify-content:flex-start!important;
  margin:0!important;padding:38px 48px 0!important;max-width:66%;white-space:normal!important;
}
body.rpt-v2 .hero .masthead .htitle{
  display:block!important;white-space:normal!important;align-items:flex-start!important;
  background:none!important;border:0!important;box-shadow:none!important;border-radius:0!important;padding:0!important;margin:0!important;
  transform:none!important;position:static!important;
}
body.rpt-v2 .hero .eyebrow{
  display:flex!important;align-items:center;gap:10px;margin:0 0 8px!important;padding:0!important;
  color:#E7CE9C!important;opacity:1!important;font-size:11px!important;line-height:1.3!important;
  letter-spacing:.32em!important;text-indent:0!important;
}
body.rpt-v2 .hero .eyebrow::before{content:"";width:26px;height:1px;background:linear-gradient(90deg,rgba(231,206,156,0),#E7CE9C)}
body.rpt-v2 .hero .eyebrow::after{display:none!important}
body.rpt-v2 .hero h1{
  margin:10px 0 10px!important;padding:0!important;font-size:54px!important;line-height:1.02!important;font-weight:400!important;
  letter-spacing:.08em!important;text-indent:0!important;color:#FFF9EA!important;-webkit-text-fill-color:#FFF9EA!important;
  background:none!important;-webkit-background-clip:initial!important;background-clip:initial!important;filter:none!important;
  text-shadow:0 2px 16px rgba(5,12,30,.60),0 0 28px rgba(227,186,102,.18);white-space:nowrap;
}
body.rpt-v2 .hero .head{text-align:left!important;padding:0!important}
body.rpt-v2 .hero .head .orn{display:none!important}
body.rpt-v2 .hero-fold{
  position:absolute;right:18px;top:18px;z-index:6;height:28px;padding:0 12px;border-radius:999px;cursor:pointer;
  border:1px solid rgba(231,206,156,.58);background:rgba(19,31,60,.93);color:#F8ECCD;font-family:var(--f);box-shadow:0 2px 6px rgba(4,10,20,.35);
  font-size:12px;letter-spacing:.04em;line-height:1.2;
}
body.rpt-v2 .hero-fold:hover{background:rgba(29,46,86,.97);border-color:rgba(231,206,156,.82);color:#FFF6E0}
body.rpt-v2.hero-compact .hero{height:96px!important}
body.rpt-v2.hero-compact .hero .hscene{display:none!important}
body.rpt-v2.hero-compact .hero .masthead{padding:32px 28px 0!important;max-width:calc(100% - 148px)}
body.rpt-v2.hero-compact .hero .eyebrow{display:none!important}
body.rpt-v2.hero-compact .hero h1{font-size:30px!important;margin:0!important}
body.rpt-v2.hero-compact .hero-fold{top:12px;right:14px}
body.rpt-v2.hero-compact .journal-shell{margin-top:14px!important}

/* ── 书页 + 左侧彩签 ──────────────────────────────────────────────── */
body.rpt-v2 .journal-shell{position:relative;max-width:1220px;margin:-34px auto 0;padding-left:96px}
body.rpt-v2 .book-rail{position:absolute;left:0;top:0;bottom:0;width:104px;z-index:6;pointer-events:none}
body.rpt-v2 .book-tabs{position:sticky;top:112px;display:flex;flex-direction:column;gap:10px;padding-top:58px;pointer-events:auto;isolation:isolate}
body.rpt-v2 .book-tab{
  position:relative;display:flex;align-items:center;justify-content:center;height:52px;width:100%;
  border-radius:12px 0 0 12px;text-decoration:none;color:#654C30!important;font-family:var(--f);
  font-size:15px!important;font-weight:600!important;letter-spacing:.1em;line-height:1.2;
  border:0!important;background:none!important;box-shadow:none!important;cursor:pointer;
  text-shadow:none;transition:color .22s ease,filter .16s ease;
}
body.rpt-v2 .book-tab::before{
  content:"";position:absolute;inset:0;z-index:0;border-radius:12px 0 0 12px;pointer-events:none;
  border:1px solid rgba(198,168,112,.78);border-right:0;
  background-color:#E6D2A6;background-image:linear-gradient(180deg,rgba(255,250,238,.35),rgba(146,112,60,.08));
  box-shadow:inset 0 1px 0 rgba(255,250,238,.65),inset 0 -2px 0 rgba(146,112,60,.16),-1px 3px 8px rgba(4,11,20,.3);
  transition:filter .16s ease;
}
body.rpt-v2 .book-tab:hover::before{filter:brightness(1.04)}
body.rpt-v2 .book-tab .bt{position:relative;z-index:2;display:block}
body.rpt-v2 .book-tab.active{color:#5A4227!important}
body.rpt-v2 .book-ind{
  position:absolute!important;left:0;top:0;width:0;height:0;z-index:1;pointer-events:none;box-sizing:border-box!important;
  border-radius:12px 0 0 12px!important;border:1px solid #C9AE79!important;border-right-color:transparent!important;opacity:0;
  background-color:#FBF7EC;background-image:linear-gradient(180deg,rgba(255,255,255,.55),rgba(246,238,221,.25));
  box-shadow:0 3px 9px rgba(30,22,10,.28),inset 0 1px 0 #fff!important;
  transition:transform .42s cubic-bezier(.22,.78,.28,1),width .42s cubic-bezier(.22,.78,.28,1),height .42s cubic-bezier(.22,.78,.28,1),opacity .16s ease!important;
  will-change:transform,width,height;
}
body.rpt-v2 .book-ind:not(.ready){transition:none!important}
body.rpt-v2 .book-tabs.book-ready .book-ind{opacity:1}
body.rpt-v2 .book-tab[data-tab="sec-7"]{font-size:13px!important;letter-spacing:.02em}

body.rpt-v2 .journal-page{
  position:relative;z-index:2;border-radius:16px!important;padding:42px 46px 44px!important;margin:0!important;max-width:none!important;
  border:0!important;color:#463828;
  background:
    radial-gradient(520px 280px at 12% 0%,rgba(255,255,255,.72),transparent 62%),
    radial-gradient(760px 500px at 100% 100%,rgba(216,188,132,.18),transparent 68%),
    linear-gradient(180deg,#FCF8ED 0%,#F8F1E1 44%,#F3EAD4 100%)!important;
  box-shadow:0 30px 64px rgba(4,11,20,.52),inset 0 1px 0 #FFFAF0,inset 0 0 70px rgba(196,166,110,.10)!important;
}
body.rpt-v2 .journal-page::before{
  content:"";position:absolute;inset:0;border-radius:16px;pointer-events:none;z-index:1;
  background:
    linear-gradient(#C7AF7F,#C7AF7F) 44px 5px/calc(100% - 88px) 1.2px no-repeat,
    linear-gradient(#D0BC94,#D0BC94) 44px 10px/calc(100% - 88px) 1px no-repeat,
    linear-gradient(#C7AF7F,#C7AF7F) 44px calc(100% - 6.2px)/calc(100% - 88px) 1.2px no-repeat,
    linear-gradient(#D0BC94,#D0BC94) 44px calc(100% - 11px)/calc(100% - 88px) 1px no-repeat,
    linear-gradient(#C7AF7F,#C7AF7F) 5px 44px/1.2px calc(100% - 88px) no-repeat,
    linear-gradient(#D0BC94,#D0BC94) 10px 44px/1px calc(100% - 88px) no-repeat,
    linear-gradient(#C7AF7F,#C7AF7F) calc(100% - 6.2px) 44px/1.2px calc(100% - 88px) no-repeat,
    linear-gradient(#D0BC94,#D0BC94) calc(100% - 11px) 44px/1px calc(100% - 88px) no-repeat;
}
body.rpt-v2 .journal-page::after{content:"";position:absolute;inset:0;border-radius:16px;pointer-events:none;opacity:.22;mix-blend-mode:multiply;background:url("{{PAPER}}") repeat}
body.rpt-v2 .pc{position:absolute;width:44px;height:44px;pointer-events:none;z-index:2;opacity:1;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 44 44'%3E%3Cg fill='none' stroke-linecap='square'%3E%3Cpath d='M44 5.6H32M32 5.6V11.2' stroke='%23C7AF7F' stroke-width='1.2'/%3E%3Cpath d='M5.6 44V32M5.6 32H11.2' stroke='%23C7AF7F' stroke-width='1.2'/%3E%3Cpath d='M44 10.5H30A19.5 19.5 0 0 0 10.5 30V44' stroke='%23D0BC94' stroke-width='1'/%3E%3Cpath d='M28 13.8A14.5 14.5 0 0 0 13.8 28' stroke='%23C7AF7F' stroke-opacity='.62' stroke-width='.9'/%3E%3C/g%3E%3C/svg%3E") center/contain no-repeat}
body.rpt-v2 .pc::after{content:none!important;display:none!important}
body.rpt-v2 .pc.tl{left:0;top:0}
body.rpt-v2 .pc.tr{right:0;top:0;transform:scaleX(-1)}
body.rpt-v2 .pc.bl{left:0;bottom:0;transform:scaleY(-1)}
body.rpt-v2 .pc.br{right:0;bottom:0;transform:scale(-1,-1)}
body.rpt-v2 .page-inner{position:relative;z-index:3}

/* ── 总览顶部信息条（封面下移的日期 / UID / 区间 / 漏保存点提示） ──── */
body.rpt-v2 .overview{padding:2px 0 0}
body.rpt-v2 .overview-head{
  position:relative;display:flex!important;align-items:center!important;justify-content:flex-start!important;
  padding:4px 2px 14px!important;margin:0 0 24px!important;border-bottom:0!important;
}
body.rpt-v2 .overview-head::after{
  content:"";position:absolute;left:0;right:0;bottom:-11px;height:18px;pointer-events:none;
  background:
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 18'%3E%3Cpath d='M9 1.4c.9 5.4 2.4 7 7.8 7.9-5.4.9-6.9 2.5-7.8 7.9-.9-5.4-2.4-7-7.8-7.9C6.6 8.4 8.1 6.8 9 1.4z' fill='%23C9A45C'/%3E%3Cpath d='M21 5.2c.4 2.3 1 3 3.3 3.4-2.3.4-2.9 1.1-3.3 3.4-.4-2.3-1-3-3.3-3.4 2.3-.4 2.9-1.1 3.3-3.4z' fill='%23C9A45C' fill-opacity='.72'/%3E%3C/svg%3E") left center/30px 18px no-repeat,
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 30 18'%3E%3Cpath d='M21 1.4c.9 5.4 2.4 7 7.8 7.9-5.4.9-6.9 2.5-7.8 7.9-.9-5.4-2.4-7-7.8-7.9 5.4-.9 6.9-2.5 7.8-7.9z' fill='%23C9A45C'/%3E%3Cpath d='M9 5.2c.4 2.3 1 3 3.3 3.4-2.3.4-2.9 1.1-3.3 3.4-.4-2.3-1-3-3.3-3.4 2.3-.4 2.9-1.1 3.3-3.4z' fill='%23C9A45C' fill-opacity='.72'/%3E%3C/svg%3E") right center/30px 18px no-repeat,
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 18'%3E%3Cpath d='M8 1.4c.8 4.7 2.1 6 6.8 6.8-4.7.8-6 2.1-6.8 6.8-.8-4.7-2.1-6-6.8-6.8C6 7.4 7.2 6.1 8 1.4z' fill='%23B8935A'/%3E%3C/svg%3E") center center/13px 18px no-repeat,
    linear-gradient(90deg,rgba(185,152,94,0) 0,rgba(185,152,94,.55) 2.8%,rgba(185,152,94,.55) 97.2%,rgba(185,152,94,0) 100%) center/100% 1px no-repeat;
}
body.rpt-v2 .overview-meta{display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 12px;width:100%}
body.rpt-v2 .om-date{
  font-size:15px!important;font-weight:600!important;color:#57421F!important;letter-spacing:.02em;
  font-variant-numeric:tabular-nums;line-height:1.4;
}
body.rpt-v2 .om-dot{color:#C9A45C;font-size:11px;line-height:1}
body.rpt-v2 .om-uid{
  font-size:12.5px!important;color:#745F40!important;letter-spacing:.06em;padding-left:10px;
  border-left:1px solid rgba(160,128,77,.38);line-height:1.4;
}
body.rpt-v2 .om-pills{display:inline-flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px;margin-left:auto!important}
body.rpt-v2 .om-pill{
  display:inline-flex!important;align-items:center!important;gap:5px;height:27px;padding:0 11px;border-radius:999px;
  font-size:12px!important;font-weight:600!important;letter-spacing:.03em;line-height:1.2;white-space:nowrap;
  color:#5A4426!important;background:linear-gradient(180deg,#EFE0BC,#E2CB9D);border:1px solid rgba(198,168,112,.72);
  box-shadow:inset 0 1px 0 rgba(255,250,238,.65),0 1px 3px rgba(70,50,20,.14);
}
body.rpt-v2 .om-pill.warn{color:#6B3623!important;background:linear-gradient(180deg,#F2DCC8,#E6C8AC);border-color:rgba(176,112,80,.55)}

/* ── 四张纸面统计牌（沿用正式版：米白卡 + 菱形标 + 彩色数字，选中金底） ── */
body.rpt-v2 .stats{
  position:static!important;display:flex!important;flex-wrap:wrap!important;justify-content:center!important;gap:14px!important;
  margin:0 0 14px!important;padding:0!important;z-index:auto!important;left:auto!important;right:auto!important;bottom:auto!important;
  background:none!important;border:0!important;box-shadow:none!important;border-radius:0!important;
}
body.rpt-v2 .stats::before,body.rpt-v2 .stats::after{display:none!important}
body.rpt-v2 .stats .stat{
  position:relative!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;
  gap:0!important;min-width:134px!important;height:auto!important;width:auto!important;padding:9px 20px 8px!important;border-radius:13px!important;
  cursor:pointer;background:linear-gradient(180deg,#FFFEFB 0%,#F6EEDC 100%)!important;
  border:1px solid #E0D0AC!important;
  box-shadow:0 8px 20px rgba(122,101,68,.20),inset 0 1px 0 #fff!important;
  font-family:var(--f)!important;letter-spacing:.14em!important;color:#5E513A!important;
  transition:transform .18s ease,box-shadow .18s ease!important;
}
body.rpt-v2 .stats .stat::before{
  content:""!important;display:block!important;position:absolute!important;inset:4px!important;margin:0!important;
  border:1px solid rgba(201,174,121,.30)!important;border-radius:9px!important;pointer-events:none!important;font-size:0!important;
  background:none!important;box-shadow:none!important;transform:none!important;
}
body.rpt-v2 .stats button.stat:not(.on):hover{transform:translateY(-2px)!important;box-shadow:0 12px 24px rgba(122,101,68,.24),inset 0 1px 0 #fff!important}
body.rpt-v2 .stats .stat.on,body.rpt-v2 .stats .stat.up.on,body.rpt-v2 .stats .stat.down.on{
  transform:none!important;
  background:linear-gradient(180deg,#F8E7BC 0%,#E6C98A 100%)!important;
  border-color:#C9AE79!important;
  box-shadow:0 8px 20px rgba(122,101,68,.24),inset 0 1px 0 rgba(255,255,255,.75)!important;
}
body.rpt-v2 .stats .stat.on::before{border-color:rgba(255,255,255,.6)!important}
body.rpt-v2 .stats .stat .k{
  display:flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;
  font-size:11.5px!important;font-weight:600!important;line-height:1.4!important;color:#5E513A!important;
  letter-spacing:.06em!important;white-space:nowrap!important;text-shadow:none!important;
}
body.rpt-v2 .stats .stat .k::before{content:""!important;display:block!important;width:6px;height:6px;flex:0 0 6px;transform:rotate(45deg);background:#C9AE79}
body.rpt-v2 .stats .stat.up .k::before{background:#4E9E6C}
body.rpt-v2 .stats .stat.down .k::before{background:#C25341}
body.rpt-v2 .stats .stat .v{display:flex!important;align-items:baseline!important;justify-content:center!important;gap:3px!important}
body.rpt-v2 .stats .stat b{
  font-family:var(--f)!important;font-size:24px!important;font-weight:800!important;line-height:1.15!important;
  color:#8A6E3C!important;letter-spacing:0!important;text-shadow:none!important;font-variant-numeric:tabular-nums!important;
}
body.rpt-v2 .stats .stat.up b{color:#2C7350!important}
body.rpt-v2 .stats .stat.down b{color:#9B3A2D!important}
body.rpt-v2 .stats .stat.on b,body.rpt-v2 .stats .stat.up.on b,body.rpt-v2 .stats .stat.down.on b{color:#6B4E22!important}
body.rpt-v2 .stats .stat .unit{font-size:11px!important;font-weight:600!important;line-height:1.2!important;color:#5E513A!important;margin-left:0!important;letter-spacing:.05em!important}

/* ── 变化之最 / 养成与活动：深蓝摘要卡 ────────────────────────────── */
body.rpt-v2 .dash{
  position:static!important;display:flex!important;flex-direction:column!important;gap:0!important;grid-template-columns:none!important;
  margin:0!important;padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;
}
body.rpt-v2 .dash::before,body.rpt-v2 .dash::after{display:none!important}
body.rpt-v2 .dcol{position:static!important;display:block!important;min-width:0!important;padding:0!important;margin:0!important}
body.rpt-v2 .dcol+.dcol::before{display:none!important}
body.rpt-v2 .dh{
  display:flex!important;align-items:center!important;flex-wrap:wrap!important;gap:8px 10px!important;
  margin:28px 2px 14px!important;padding:0!important;
}
body.rpt-v2 .dh b{
  display:flex!important;align-items:center;gap:9px;font-size:21.5px!important;font-weight:600!important;
  color:#59431F!important;letter-spacing:.08em!important;line-height:1.3!important;
}
body.rpt-v2 .dh b.ev-h::before{display:none!important}
body.rpt-v2 .dh .dh-ico{
  display:block!important;width:26px!important;height:26px!important;flex:0 0 26px!important;
  object-fit:contain!important;margin:0!important;filter:none!important;
}
body.rpt-v2 .dh>span{font-size:12.5px!important;color:#7A6748!important;letter-spacing:.04em!important}
body.rpt-v2 .dh-note{
  position:relative;margin-left:2px!important;flex:0 0 auto;align-self:center;display:inline-flex!important;align-items:center;justify-content:center;
  width:18px!important;height:18px!important;padding:0!important;border-radius:50%!important;
  border:1px solid #B99A63!important;background:#FFFDF8!important;color:#785A28!important;
  font-family:var(--f)!important;font-size:11px!important;font-weight:700!important;line-height:1!important;letter-spacing:0;cursor:help;outline:none;
}
body.rpt-v2 .dh:after{content:"";flex:1;min-width:24px;height:1px;background:linear-gradient(90deg,rgba(185,152,94,.55),rgba(185,152,94,.06))}

/* 深蓝卡的共用底与双金线 */
body.rpt-v2 .tops .top,body.rpt-v2 .stars .star,body.rpt-v2 .evts{
  position:relative;border-radius:11px!important;color:#F4ECD9!important;
  border:1px solid rgba(211,182,127,.62)!important;
  background:linear-gradient(180deg,#535D72 0%,#444D5F 44%,#394253 100%)!important;
  box-shadow:0 8px 20px rgba(25,22,14,.28),inset 0 1px 0 rgba(255,255,255,.13)!important;
}
body.rpt-v2 .tops .top::before,body.rpt-v2 .stars .star::before,body.rpt-v2 .evts::before{
  content:"";position:absolute;inset:4px;border:1px solid rgba(231,207,163,.26);border-radius:8px;pointer-events:none;
}
body.rpt-v2 .tops .top::after,body.rpt-v2 .stars .star::after,body.rpt-v2 .evts::after{
  content:"";position:absolute;inset:0;border-radius:11px;pointer-events:none;background:
    radial-gradient(circle at 11px 11px,rgba(238,215,168,.9) 0 1.5px,transparent 2px),
    radial-gradient(circle at calc(100% - 11px) 11px,rgba(238,215,168,.9) 0 1.5px,transparent 2px),
    radial-gradient(circle at 11px calc(100% - 11px),rgba(238,215,168,.9) 0 1.5px,transparent 2px),
    radial-gradient(circle at calc(100% - 11px) calc(100% - 11px),rgba(238,215,168,.9) 0 1.5px,transparent 2px);
}

/* 变化之最 TOP 列表 */
body.rpt-v2 .tops{
  display:grid!important;grid-template-columns:1fr 1fr!important;gap:18px!important;flex-direction:row!important;
  align-items:stretch!important;margin:0!important;
}
body.rpt-v2 .tops .top{flex:none!important;min-width:0!important;padding:20px 24px 14px!important;overflow:hidden}
body.rpt-v2 .top-h{
  position:relative;z-index:1;display:flex!important;align-items:center!important;justify-content:flex-start!important;gap:9px!important;
  padding:1px 2px 11px!important;margin:0 0 8px!important;border-bottom:1px solid rgba(228,203,155,.28)!important;
}
body.rpt-v2 .top-h .sk{
  display:inline-flex!important;align-items:center!important;gap:8px!important;padding:0!important;border-radius:0!important;
  background:none!important;box-shadow:none!important;color:#F3DAA6!important;
  font-size:22px!important;font-weight:600!important;letter-spacing:.09em!important;line-height:1.3!important;
}
body.rpt-v2 .top-h .sk::before{
  content:"";width:24px;height:24px;flex:0 0 24px;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.4c.9 6.7 2.9 8.7 9.6 9.6-6.7.9-8.7 2.9-9.6 9.6-.9-6.7-2.9-8.7-9.6-9.6 6.7-.9 8.7-2.9 9.6-9.6z' fill='%23E9CE96'/%3E%3C/svg%3E") center/contain no-repeat;
}
body.rpt-v2 .top-h em{
  margin-left:auto!important;font-style:normal!important;font-size:13px!important;font-weight:600!important;letter-spacing:.14em!important;
  color:#EED6A2!important;padding:2px 11px 3px!important;border-radius:999px!important;line-height:1.3!important;
  background:rgba(18,26,42,.28)!important;border:1px solid rgba(231,205,153,.42)!important;
}
body.rpt-v2 .top ol{
  position:relative;z-index:1;display:flex!important;flex-direction:column!important;gap:0!important;margin:0!important;padding:0!important;list-style:none!important;
}
body.rpt-v2 .top li{
  display:flex!important;align-items:center!important;gap:13px!important;height:44px!important;min-width:0!important;
  padding:0 4px!important;margin:0!important;border-top:0!important;border-bottom:1px solid rgba(228,203,155,.12)!important;
}
body.rpt-v2 .top li:last-child{border-bottom:0!important}
body.rpt-v2 .top .ti{
  flex:0 0 36px!important;width:36px!important;height:36px!important;border-radius:7px!important;overflow:hidden!important;
  box-shadow:0 0 0 1px rgba(255,255,255,.18),0 1px 3px rgba(0,0,0,.3)!important;background:none!important;
}
body.rpt-v2 .top .ti img{width:100%!important;height:100%!important;object-fit:cover!important;display:block!important}
body.rpt-v2 .top .tn{
  flex:1!important;min-width:0;font-size:16px!important;font-weight:500!important;color:#F3ECDD!important;
  line-height:1.35!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
body.rpt-v2 .top .tv{
  flex:none;font-size:17px!important;font-weight:600!important;letter-spacing:.02em!important;white-space:nowrap;
  padding:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;
  font-variant-numeric:tabular-nums;line-height:1.4!important;
}
body.rpt-v2 .top.up .tv{color:#C0E193!important}
body.rpt-v2 .top.dn .tv{color:#FFD9CB!important}
body.rpt-v2 .top-none{position:relative;z-index:1;font-size:12.5px!important;color:#C3CAD8!important;padding:6px 0 4px}

/* 短跨度：两颗星也做成深蓝卡 */
body.rpt-v2 .stars{display:grid!important;grid-template-columns:1fr 1fr!important;gap:18px!important;flex-direction:row!important}
body.rpt-v2 .stars .star{flex:none!important;min-width:0!important;padding:14px 16px!important;gap:12px!important;overflow:hidden}
body.rpt-v2 .stars .star .sico{width:54px!important;height:54px!important;flex:0 0 54px!important;border-radius:8px!important;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.16),0 3px 7px rgba(0,0,0,.32)!important;position:relative;z-index:1}
body.rpt-v2 .stars .star .sico img{width:100%;height:100%;object-fit:cover;display:block}
body.rpt-v2 .stars .star .smeta{position:relative;z-index:1;min-width:0;flex:1}
body.rpt-v2 .stars .star .sk{font-size:12px!important;letter-spacing:.12em;color:#EBD3A0!important}
body.rpt-v2 .stars .star .sn{font-size:15px!important;font-weight:600!important;color:#F4ECD9!important;line-height:1.35!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
body.rpt-v2 .stars .star .sv{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:1px;margin-top:2px;font-size:20px!important;font-weight:700!important;line-height:1.25!important;letter-spacing:.02em;font-variant-numeric:tabular-nums}
body.rpt-v2 .stars .star.up .sv{color:#C0E193!important}
body.rpt-v2 .stars .star.dn .sv{color:#FFD9CB!important}
body.rpt-v2 .stars .star.empty .sv{color:#D7DEE8!important;font-size:17px!important;font-weight:500!important}
body.rpt-v2 .stars .star .sv small{display:block!important;margin:0!important;font-size:11.5px!important;font-weight:500!important;color:#BDC5D5!important;letter-spacing:.02em;white-space:nowrap}

/* ── 养成与活动：页头三枚灰底白字徽章 + 深蓝明细卡 ─────────────────── */
body.rpt-v2 .dh .ev-ar,body.rpt-v2 .dh .ev-meta{
  display:inline-flex!important;align-items:center;gap:6px;height:31px!important;padding:0 12px 0 8px!important;border-radius:999px!important;
  font-size:12.5px!important;font-weight:600!important;letter-spacing:.03em!important;line-height:1!important;
  color:#FFFFFF!important;white-space:nowrap;text-shadow:0 1px 1px rgba(0,0,0,.25);
  background:linear-gradient(180deg,#535D72,#444D5F)!important;
  box-shadow:inset 0 0 0 1px rgba(228,203,155,.28),inset 0 1px 0 rgba(255,255,255,.16),0 2px 5px rgba(20,26,36,.22)!important;
}
body.rpt-v2 .dh .ev-ar{margin-left:auto!important}
body.rpt-v2 .dh .ev-meta.chg,body.rpt-v2 .dh .ev-ar.chg{color:#FFFFFF!important}
body.rpt-v2 .dh .ev-meta.off{
  background:rgba(255,253,248,.55)!important;box-shadow:none!important;border:1px dashed #A9A49A!important;
  color:#6E6A62!important;text-shadow:none;padding-left:10px!important;
}
body.rpt-v2 .dh .ev-ar span,body.rpt-v2 .dh .ev-meta span{font-size:inherit!important;color:inherit!important;letter-spacing:inherit!important}
body.rpt-v2 .dh .ev-ar-ico,body.rpt-v2 .dh .ev-bp-ico,body.rpt-v2 .dh .ev-wk-ico{
  width:19px!important;height:19px!important;flex:0 0 19px!important;object-fit:contain;display:block;
}
body.rpt-v2 .dh .ev-ar-ico{filter:brightness(0) invert(1)!important}
body.rpt-v2 .dh .ev-bp-ico,body.rpt-v2 .dh .ev-wk-ico{filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}
body.rpt-v2 .dh .ev-bp-arrow{color:#FFFFFF!important;font-size:19px!important;margin:0 2px;line-height:1}

body.rpt-v2 .evts{padding:10px 18px 6px!important;margin:0!important;overflow:hidden}
body.rpt-v2 .ev-r{
  position:relative;z-index:1;display:flex!important;gap:10px!important;align-items:flex-start!important;
  padding:7px 2px!important;margin:0!important;font-size:12.5px!important;line-height:1.55!important;
  color:#F1E9DA!important;border-bottom:1px solid rgba(228,203,155,.13)!important;
}
body.rpt-v2 .ev-r:last-child{border-bottom:0!important}
body.rpt-v2 .ev-i{flex:0 0 26px!important;width:26px!important;height:30px!important;margin-top:0!important;object-fit:contain!important;display:block!important;filter:none!important}
body.rpt-v2 .ev-i.none{visibility:hidden}
body.rpt-v2 .ev-k{
  flex:0 0 64px!important;padding-top:4px!important;font-size:13.5px!important;font-weight:600!important;letter-spacing:.06em!important;
  color:#EFD8A4!important;line-height:1.48!important;white-space:nowrap!important;
}
body.rpt-v2 .ev-v{flex:1!important;min-width:0!important;word-break:break-word;font-size:12.5px!important;line-height:1.6;color:#F1E9DA!important}
body.rpt-v2 .ev-v.ev-tags{display:flex!important;flex-wrap:wrap!important;align-items:center!important;gap:4px 6px!important}
body.rpt-v2 .ev-t{
  display:inline-block!important;max-width:100%;padding:1px 8px 2px!important;border-radius:999px!important;
  font-size:12px!important;line-height:1.5!important;color:#F3EBDD!important;
  background:rgba(18,26,44,.30)!important;box-shadow:inset 0 0 0 1px rgba(228,203,155,.22)!important;
}
body.rpt-v2 .ev-tags.ev-cut .ev-x{display:none!important}
body.rpt-v2 .ev-r.off .ev-v{color:#C3CAD8!important;font-style:normal;padding-left:28px;position:relative}
body.rpt-v2 .ev-r.off .ev-v::before{content:"✦";position:absolute;left:4px;top:0;color:rgba(231,207,163,.6);font-size:11px}
body.rpt-v2 .ev-sig{display:inline-block;width:15px;height:15px;object-fit:contain;vertical-align:-2.5px;margin:0 5px 0 0;opacity:.9;filter:brightness(0) invert(1)!important}
body.rpt-v2 .ev-r:has(.ev-og){align-items:flex-start!important}
body.rpt-v2 .ev-r:has(.ev-og) .ev-k{padding-top:4px}
body.rpt-v2 .ev-og{display:inline-flex;align-items:center;flex-wrap:wrap;gap:7px;max-width:100%}
body.rpt-v2 .ev-og .ev-sig{width:30px;height:30px;flex:none;opacity:1;margin:0}
body.rpt-v2 .ev-ogc{
  display:inline-flex!important;flex-wrap:wrap!important;align-items:center!important;gap:6px!important;min-width:0;
  padding:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;
}
body.rpt-v2 .ev-ogc .ev-t{
  display:inline-flex!important;align-items:center!important;gap:4px;height:23px!important;padding:0 9px!important;line-height:1.2;
  background:rgba(18,26,44,.32)!important;box-shadow:inset 0 0 0 1px rgba(228,203,155,.26)!important;
}
body.rpt-v2 .ev-ogc .ev-sig{width:12px;height:12px;flex:none;opacity:.9;margin:0;vertical-align:0}

body.rpt-v2 .ev-more{
  display:inline-flex!important;align-items:center;gap:3px;margin-left:2px!important;height:22px!important;padding:0 10px!important;
  border-radius:999px!important;border:1px solid rgba(201,174,121,.62)!important;cursor:pointer;vertical-align:0!important;
  background:linear-gradient(180deg,#FFFDF8,#F3EAD6)!important;color:#5A4227!important;
  font-family:var(--f)!important;font-size:12px!important;font-weight:600!important;letter-spacing:.04em!important;line-height:1.4!important;
  box-shadow:0 2px 5px rgba(0,0,0,.25),inset 0 1px 0 #fff!important;
}
body.rpt-v2 .ev-more:hover{filter:brightness(1.03);border-color:#C9AE79!important}
body.rpt-v2 .ev-more::after{font-size:11px!important}
body.rpt-v2 .ev-fold{
  display:inline-flex!important;align-items:center;gap:3px;padding:1px 9px 2px!important;border-radius:999px!important;
  border:1px dashed rgba(228,203,155,.62)!important;background:rgba(18,26,44,.22)!important;color:#F1D8A4!important;
  font-family:var(--f)!important;font-size:12px!important;font-weight:600!important;letter-spacing:.04em!important;line-height:1.5!important;cursor:pointer;
}
body.rpt-v2 .ev-fold:hover{background:rgba(18,26,44,.4)!important;border-color:rgba(231,205,153,.9)!important}
body.rpt-v2 .ev-fold::after{font-size:11px!important}

/* 展开的明细：浅纸插页（沿用旧明细样式，抬到 11–12px 并压深浅色字） */
body.rpt-v2 .ev-d{
  position:relative;z-index:1;margin:2px 0 10px 64px!important;padding:12px 14px 12px!important;border-radius:10px!important;
  background:#FBF7EC!important;border:1px solid rgba(201,174,121,.48)!important;
  box-shadow:inset 0 1px 0 #fff,0 3px 9px rgba(10,14,22,.25)!important;
  font-size:12px!important;line-height:1.6!important;color:#4F4636!important;
}
body.rpt-v2 .ev-d[hidden]{display:none!important}
body.rpt-v2 .ev-d-h{font-size:12px!important;font-weight:600!important;letter-spacing:.06em!important;color:#7A5A28!important;margin-bottom:7px!important}
body.rpt-v2 .ad-name,body.rpt-v2 .ch-name{font-size:13px!important;color:#3D3324!important}
body.rpt-v2 .ad-name em{font-size:11.5px!important;color:#6E5C40!important}
body.rpt-v2 .ad-main{font-size:12px!important;color:#4E4336!important}
body.rpt-v2 .ad-sub,body.rpt-v2 .ch-sub,body.rpt-v2 .qd-d,body.rpt-v2 .ac span{font-size:12px!important;line-height:1.55!important;color:#675842!important}
body.rpt-v2 .ad-rolls{font-size:11px!important;color:#7A5A28!important}
body.rpt-v2 .ac b{font-size:12.5px!important;color:#3D3324!important}
body.rpt-v2 .qd-k{font-size:11px!important;color:#7A5A28!important}
body.rpt-v2 .qd b{font-size:12.5px!important;color:#3D3324!important}
body.rpt-v2 .ch-tag{font-size:11px!important;color:#7A6A50!important}
body.rpt-v2 .rar{font-size:11px!important}
body.rpt-v2 .ad-hit{font-size:11.5px!important}
body.rpt-v2 .ad-hit b{font-size:11px!important}

/* ── 章节横幅（官方名片条 + Q 版贴纸 + 居中标题） ─────────────────── */
body.rpt-v2 .cwrap{max-width:none!important;margin:0!important;padding:0!important}
body.rpt-v2 .sec-anchor{display:block;position:relative;top:-20px;scroll-margin-top:20px}
body.rpt-v2 .csec{
  display:grid;grid-template-columns:repeat(9,minmax(0,1fr))!important;column-gap:10px!important;row-gap:20px!important;
  align-items:start!important;margin:52px 0 0!important;padding:0!important;scroll-margin-top:24px;
}
body.rpt-v2 .csec-h{
  grid-column:1/-1!important;position:relative!important;display:block!important;height:118px!important;margin:0 0 4px!important;padding:0!important;
  border-radius:11px!important;overflow:visible!important;isolation:isolate;border:1px solid rgba(211,182,127,.62)!important;
  background-color:transparent!important;background-repeat:no-repeat!important;
  background-size:cover,cover!important;background-position:center,center 42%!important;
  background-image:linear-gradient(90deg,rgba(20,30,52,.92) 0%,rgba(20,30,52,.76) 32%,rgba(20,30,52,.28) 60%,rgba(20,30,52,0) 84%),var(--secbg)!important;
  box-shadow:0 8px 18px rgba(35,27,12,.24)!important;
}
body.rpt-v2 .csec-h::before{
  content:"";position:absolute;inset:4px;border:1px solid rgba(255,255,255,.28);border-radius:7px;pointer-events:none;z-index:1;
}
body.rpt-v2 .csec-h::after{content:"";display:none}
body.rpt-v2 .csec-h.plain{
  background-image:linear-gradient(120deg,#3A4458 0%,#55617C 55%,#3D475B 100%)!important;
}
body.rpt-v2 .csec-h.plain::after{
  display:block;position:absolute;right:64px;top:50%;transform:translateY(-50%);width:92px;height:92px;z-index:3;opacity:.9;border:0;inset:auto;border-radius:0;box-shadow:none;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='46' fill='none' stroke='%23E6CC96' stroke-opacity='.55' stroke-width='1.2'/%3E%3Ccircle cx='50' cy='50' r='37' fill='none' stroke='%23E6CC96' stroke-opacity='.38' stroke-width='1' stroke-dasharray='2 4'/%3E%3Cpath d='M50 10c2.4 21 8.6 27.2 30 30-21.4 2.8-27.6 9-30 30-2.4-21-8.6-27.2-30-30 21.4-2.8 27.6-9 30-30z' fill='%23EAD09A'/%3E%3Cpath d='M50 33l4.2 12.8L67 50l-12.8 4.2L50 67l-4.2-12.8L33 50l12.8-4.2z' fill='%23FFF7E4' fill-opacity='.82'/%3E%3C/svg%3E") center/contain no-repeat;
}
body.rpt-v2 .csec-h .cava{
  position:absolute!important;right:34px!important;bottom:-10px!important;height:138px!important;width:auto!important;margin:0!important;
  z-index:4!important;filter:drop-shadow(0 6px 9px rgba(9,15,26,.4))!important;
}
body.rpt-v2 .csec-h .cava[alt="空"],body.rpt-v2 .csec-h .cava[alt="荧"]{transform:scaleX(-1)!important}
body.rpt-v2 .csec-t{
  position:absolute;left:28px;top:50%;transform:translateY(-50%);z-index:3;display:flex;flex-direction:column;gap:4px;max-width:62%;
}
body.rpt-v2 .csec-row{display:flex!important;align-items:baseline!important;gap:12px}
body.rpt-v2 .csec-h .ctitle{
  position:static!important;display:inline-block!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;
  font-size:34px!important;font-weight:600!important;line-height:1.08!important;letter-spacing:.1em!important;color:#FFFBF0!important;
  background:none!important;box-shadow:none!important;text-shadow:0 2px 10px rgba(8,14,30,.55)!important;white-space:nowrap;
}
body.rpt-v2 .csec-h .ccnt{
  display:inline-block!important;margin:0!important;padding:3px 11px 4px!important;border-radius:999px!important;line-height:1.35!important;
  border:1px solid rgba(232,206,152,.5)!important;background:rgba(18,28,50,.5)!important;color:#F1D8A0!important;
  font-size:13px!important;font-weight:600!important;letter-spacing:.06em!important;white-space:nowrap;box-shadow:none!important;text-shadow:none!important;
  font-variant-numeric:tabular-nums;
}

/* 分组标题 + 9 列分支栅格 */
body.rpt-v2 .cbranch{margin:0!important;min-width:0!important;grid-column:span var(--n,9)}
body.rpt-v2 .csub{
  display:flex!important;align-items:center!important;gap:9px!important;flex-wrap:nowrap!important;
  margin:0 2px 12px!important;padding:0!important;font-size:18.5px!important;font-weight:600!important;line-height:1.35!important;
  letter-spacing:.07em!important;color:#5B4523!important;font-family:var(--f)!important;white-space:nowrap!important;
}
body.rpt-v2 .csub::before{
  content:""!important;width:15px;height:15px;flex:0 0 15px;display:inline-block!important;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.4c.9 6.7 2.9 8.7 9.6 9.6-6.7.9-8.7 2.9-9.6 9.6-.9-6.7-2.9-8.7-9.6-9.6 6.7-.9 8.7-2.9 9.6-9.6z' fill='%23BE9755'/%3E%3C/svg%3E") center/contain no-repeat!important;
}
body.rpt-v2 .csub.has-ico::before{display:none!important}
body.rpt-v2 .csub .csub-ico{width:27px!important;height:27px!important;flex:0 0 27px!important;object-fit:contain!important;display:block!important;margin:0!important;filter:drop-shadow(0 1px 2px rgba(70,50,20,.28));vertical-align:0!important}
body.rpt-v2 .csub em{
  font-style:normal!important;font-size:11.5px!important;font-weight:600!important;letter-spacing:.03em!important;color:#755A2C!important;
  padding:1px 8px 2px!important;border-radius:999px!important;line-height:1.5!important;margin:0!important;
  background:rgba(201,169,106,.17)!important;border:1px solid rgba(163,130,75,.45)!important;white-space:nowrap;
}
body.rpt-v2 .csub::after{content:"";flex:1;height:1px;margin-left:4px;background:linear-gradient(90deg,rgba(160,128,77,.55),rgba(160,128,77,.05))}

body.rpt-v2 .cbranch .cgrid.tiles{
  display:grid!important;grid-template-columns:repeat(var(--n,9),minmax(0,1fr))!important;gap:10px!important;align-items:stretch!important;
}
body.rpt-v2 .csec>.cgrid.tiles{
  grid-column:1/-1!important;display:flex!important;flex-wrap:wrap!important;justify-content:center!important;gap:10px!important;align-items:stretch!important;
}
body.rpt-v2 .csec>.cgrid.tiles .card.tile{flex:0 0 calc((100% - 80px)/9)!important}
body.rpt-v2 .cmore{font-size:12px!important;color:#6E5C40!important}

/* ── 背包式物品卡（深灰蓝格 + 官方图标 + 星级 + 涨跌胶囊） ───────────── */
body.rpt-v2 .cgrid.tiles .card.tile{
  position:relative!important;display:flex!important;flex-direction:column!important;align-items:center!important;gap:0!important;
  padding:11px 5px 8px!important;min-height:156px!important;border-radius:9px!important;
  border:1px solid rgba(213,187,133,.30)!important;text-align:center!important;cursor:pointer;
  background:linear-gradient(180deg,#4E586C 0%,#414A5A 55%,#37404F 100%)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 2px 4px rgba(40,30,10,.16)!important;
  color:#F4EDDC!important;transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease!important;
}
body.rpt-v2 .cgrid.tiles .card.tile:hover{
  transform:translateY(-2px)!important;border-color:rgba(233,205,148,.74)!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.14),0 8px 16px rgba(25,22,14,.25)!important;
}
body.rpt-v2 .cgrid.tiles .card.tile:has(.cico.r5){
  border-color:rgba(224,190,112,.52)!important;background:linear-gradient(180deg,#586073 0%,#454D5D 55%,#383F4E 100%)!important;
}
body.rpt-v2 .cgrid.tiles .card.tile:has(.cico.r5)::before{
  content:"";position:absolute;inset:0;border-radius:9px;pointer-events:none;
  background:radial-gradient(120px 62px at 50% 0%,rgba(235,198,112,.20),transparent 72%);
}
body.rpt-v2 .card.tile .cico{
  position:relative!important;width:62px!important;height:62px!important;aspect-ratio:auto!important;flex:0 0 62px!important;
  border-radius:8px!important;overflow:hidden!important;display:block!important;background:#3C4556!important;
  box-shadow:0 0 0 1px rgba(255,255,255,.16),0 3px 7px rgba(0,0,0,.32)!important;z-index:1;
}
body.rpt-v2 .card.tile .cico img{width:100%!important;height:100%!important;object-fit:cover!important;display:block!important}
body.rpt-v2 .card.tile .cico:empty{display:none!important}
body.rpt-v2 .card.tile .cico .bdg{
  position:absolute!important;left:2px!important;top:2px!important;right:auto!important;bottom:auto!important;z-index:3;margin:0!important;
  font-style:normal!important;font-size:11px!important;line-height:1.35!important;padding:0 4px 1px!important;border-radius:5px!important;font-weight:600!important;
  box-shadow:0 1px 3px rgba(0,0,0,.35)!important;
}
body.rpt-v2 .card.tile .cico .bdg.cap{background:#7A2E22!important;color:#FFE9DC!important;box-shadow:inset 0 0 0 1px rgba(255,190,160,.4),0 1px 3px rgba(0,0,0,.35)!important}
body.rpt-v2 .card.tile .cico .bdg.warn{background:#6E4A12!important;color:#FFF1CF!important;box-shadow:inset 0 0 0 1px rgba(255,215,150,.38),0 1px 3px rgba(0,0,0,.35)!important}
body.rpt-v2 .card.tile .cico img.badge-chef{position:absolute!important;right:1px!important;bottom:1px!important;top:auto!important;left:auto!important;height:42px!important;width:auto!important;z-index:2;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))!important}
body.rpt-v2 .card.tile .cico img.badge-chef.fb{width:34px!important;height:34px!important;border-radius:50%!important;object-fit:cover!important;box-shadow:0 0 0 1.5px rgba(255,250,238,.85),0 1px 3px rgba(0,0,0,.45)!important;filter:none!important}
/* 特色料理：菜品图标与角色表情包并排，互不遮挡 */
body.rpt-v2 .card.tile.chefcard .cico{
  display:flex!important;align-items:flex-end!important;justify-content:space-between!important;gap:2px!important;
  width:100%!important;height:52px!important;flex:0 0 52px!important;margin:5px 0!important;padding:0 1px!important;
  overflow:visible!important;background:none!important;box-shadow:none!important;border-radius:0!important;
}
body.rpt-v2 .card.tile.chefcard .cico > img:first-child{
  width:50px!important;height:50px!important;flex:0 0 50px!important;border-radius:8px!important;object-fit:cover!important;
  background:#3C4556!important;box-shadow:0 0 0 1px rgba(255,255,255,.16),0 3px 7px rgba(0,0,0,.32)!important;display:block!important;
}
body.rpt-v2 .card.tile.chefcard .cico img.badge-chef{
  position:static!important;height:36px!important;width:auto!important;max-width:38px!important;flex:0 1auto!important;margin:0!important;
  object-fit:contain!important;filter:drop-shadow(0 1px 2px rgba(0,0,0,.45))!important;
}
body.rpt-v2 .card.tile.chefcard .cico img.badge-chef.fb{width:34px!important;height:34px!important;border-radius:50%!important;object-fit:cover!important;box-shadow:0 0 0 1.5px rgba(255,250,238,.85),0 1px 3px rgba(0,0,0,.45)!important;filter:none!important}
body.rpt-v2 .rstars{
  position:relative;z-index:1;display:block;margin-top:6px;height:11px;line-height:11px;
  font-size:11px!important;letter-spacing:1.2px;color:#F8D27A!important;text-shadow:0 1px 2px rgba(0,0,0,.3);white-space:nowrap;
}
body.rpt-v2 .card.tile .cmeta{
  position:relative;z-index:1;width:100%!important;flex:1!important;min-width:0;display:flex!important;flex-direction:column!important;align-items:center!important;gap:0!important;
}
body.rpt-v2 .card.tile .cname{
  margin:5px 0 0!important;padding:0!important;min-height:33px!important;max-width:100%;
  font-size:12.5px!important;font-weight:600!important;line-height:1.35!important;color:#F6EFE0!important;
  text-align:center!important;white-space:normal!important;word-break:break-all;
  display:-webkit-box!important;-webkit-line-clamp:2!important;-webkit-box-orient:vertical!important;overflow:hidden!important;
}
body.rpt-v2 .card.tile .cnum{
  width:100%!important;margin-top:auto!important;padding-top:5px!important;min-height:22px!important;
  display:flex!important;align-items:center!important;justify-content:center!important;flex-wrap:wrap!important;gap:3px 5px!important;
  font-size:15px!important;font-weight:700!important;line-height:1!important;color:#FFF9EA!important;
  white-space:normal!important;text-shadow:0 1px 2px rgba(0,0,0,.35);font-variant-numeric:tabular-nums;
}
body.rpt-v2 .card.tile .cnum.long{font-size:13.5px!important}
body.rpt-v2 .card.tile .cnum i{
  font-style:normal!important;font-size:11px!important;font-weight:600!important;line-height:1.3!important;
  padding:2px 6px 3px!important;border-radius:999px!important;white-space:nowrap!important;top:0!important;
}
body.rpt-v2 .card.tile .cnum i.up{color:#D2EFA6!important;background:rgba(120,165,80,.20)!important;box-shadow:inset 0 0 0 1px rgba(152,196,106,.40)!important}
body.rpt-v2 .card.tile .cnum i.down{color:#FFC2AE!important;background:rgba(180,82,60,.24)!important;box-shadow:inset 0 0 0 1px rgba(214,120,96,.40)!important}
body.rpt-v2 .card.tile .cchef{
  position:static!important;display:inline-block!important;width:auto!important;max-width:100%;margin-top:2px!important;
  font-size:11px!important;font-weight:600!important;line-height:1.45!important;padding:0 5px!important;border-radius:4px!important;
  color:#F1D8A4!important;background:rgba(18,26,44,.35)!important;border:1px solid rgba(231,205,153,.25)!important;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
}
body.rpt-v2 .card.tile .cpin{
  position:absolute!important;right:5px!important;top:5px!important;z-index:4;width:22px!important;height:22px!important;
  padding:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;
  display:flex!important;align-items:center!important;justify-content:center;cursor:pointer;
  color:rgba(238,224,195,.30)!important;opacity:1!important;transition:color .15s ease,transform .15s ease;
}
body.rpt-v2 .card.tile .cpin:hover{color:#F0CF88!important;transform:scale(1.15)}
body.rpt-v2 .card.tile.pin .cpin,body.rpt-v2 .card.tile .cpin.on{color:#F4D07E!important;background:none!important;border:0!important;opacity:1!important}
body.rpt-v2 .card.tile .cpin svg{width:12px!important;height:12px!important}
body.rpt-v2 .cgrid.tiles .card.tile.hide,body.rpt-v2 .card.hide{display:none!important}

/* ── 页脚 ─────────────────────────────────────────────────────────── */
body.rpt-v2 .foot{position:relative;z-index:3;margin:34px 0 0!important;padding:20px 0 0!important;text-align:center}
body.rpt-v2 .foot::before{content:"";display:block;height:1px;margin:0 0 14px;background:linear-gradient(90deg,transparent,rgba(185,152,94,.55),transparent)}
body.rpt-v2 .foot .brand{display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:8px}
body.rpt-v2 .foot .brand i{display:none}
body.rpt-v2 .foot .brand b{display:inline-block;width:15px;height:15px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.4c.9 6.7 2.9 8.7 9.6 9.6-6.7.9-8.7 2.9-9.6 9.6-.9-6.7-2.9-8.7-9.6-9.6 6.7-.9 8.7-2.9 9.6-9.6z' fill='%23BE9755'/%3E%3C/svg%3E") center/contain no-repeat}
body.rpt-v2 .foot .fhint{margin:4px auto!important;max-width:860px;font-size:12px!important;line-height:1.7!important;color:#6E5C40!important;letter-spacing:.04em;text-align:center}
body.rpt-v2 .foot .fhint:first-of-type{color:#7A5A28!important;font-weight:600}

/* ── 回到顶部 ─────────────────────────────────────────────────────── */
body.rpt-v2 #top{
  position:fixed!important;right:26px!important;bottom:28px!important;z-index:70;width:44px!important;height:44px!important;border-radius:50%!important;
  display:none;align-items:center!important;justify-content:center!important;cursor:pointer;font-size:14px!important;
  color:#F3DAA6!important;border:1px solid rgba(230,203,148,.55)!important;
  background:linear-gradient(180deg,#5B657A,#424A5B)!important;
  box-shadow:0 6px 16px rgba(4,11,20,.45),inset 0 1px 0 rgba(255,255,255,.18)!important;
}
body.rpt-v2 #top.show{display:flex!important}

/* ── 浮层（走势弹窗 / 提示 / 关注栏）沿用旧样式，补齐小字与对比度 ──── */
body.rpt-v2 .rsp-lab{font-size:11px!important;color:#6E5C40!important}
body.rpt-v2 .rsp-note{font-size:12px!important;color:#6E5C40!important}
body.rpt-v2 .rt-num i,body.rpt-v2 .rpd-num i{font-size:11.5px!important}
body.rpt-v2 .rpd-title em{font-size:12px!important;color:#6E5C40!important}
body.rpt-v2 .rpd-num{font-size:14px!important}
body.rpt-v2 .rpd-name{font-size:13px!important}
body.rpt-v2 .rpd-card{background:#FFFDF8!important}
body.rpt-v2 .rpt-tip,body.rpt-v2 .rpt-dialog,body.rpt-v2 .rpt-dock{font-family:var(--f);font-synthesis-weight:none}
body.rpt-v2 .rt-name{font-size:14px!important}
body.rpt-v2 .rmd-basis,body.rpt-v2 .rsel-lab{font-size:12.5px!important;color:#6E5C40!important}

/* ── 关注栏：深蓝浮条，与深蓝摘要卡同一套材质 ───────────────────────── */
body.rpt-v2 .rpt-dock{
  background:rgba(50,60,78,.97)!important;border:1px solid rgba(211,182,127,.58)!important;color:#F4ECD9!important;
  box-shadow:0 10px 28px rgba(4,11,20,.5),inset 0 0 0 1px rgba(255,255,255,.08)!important;
}
body.rpt-v2 .rpd-title{color:#F3DAA6!important}
body.rpt-v2 .rpd-title em{color:#C3CAD8!important}
body.rpt-v2 .rpd-fold{background:rgba(18,26,44,.35)!important;border-color:rgba(228,203,155,.32)!important;color:#F1D8A4!important}
body.rpt-v2 .rpd-fold:hover{background:rgba(18,26,44,.55)!important;border-color:rgba(231,205,153,.65)!important}
body.rpt-v2 .rpd-card{
  background:linear-gradient(180deg,#535D72,#3F485A)!important;border-color:rgba(211,182,127,.38)!important;color:#F1E8D7!important;
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08)!important;
}
body.rpt-v2 .rpd-card:hover{border-color:rgba(233,205,148,.7)!important}
body.rpt-v2 .rpd-name{color:#F3EAD9!important}
body.rpt-v2 .rpd-num{color:#FFF9EA!important}
body.rpt-v2 .rpd-num i.up{color:#D2EFA6!important;background:rgba(120,165,80,.2)!important}
body.rpt-v2 .rpd-num i.down{color:#FFC2AE!important;background:rgba(180,82,60,.24)!important}
body.rpt-v2 .rpd-x{background:rgba(18,26,44,.35)!important;border-color:rgba(228,203,155,.32)!important;color:#F1D8A4!important}
body.rpt-v2 .rpd-x:hover{background:rgba(18,26,44,.55)!important;border-color:rgba(231,205,153,.65)!important;color:#FFF3D6!important}
body.rpt-v2 .rpt-dock .rsp-note{color:#C3CAD8!important}
body.rpt-v2 .rpt-dock .rsp-line{stroke:#E6C989}
body.rpt-v2 .rpt-dock .rsp-dot{background:#3F485A;border-color:#E6C989}
body.rpt-v2 .rpt-dock .rsp-dot i{background:#FFF3D6}
body.rpt-v2 .rpt-dock .rsp-lab{color:#D8DEE9!important}

/* ── 走势弹窗 / 悬浮小卡：保留浅纸插页，压深小字保证对比度 ─────────── */
body.rpt-v2 .rpt-tip,body.rpt-v2 .rpt-dialog{background:linear-gradient(180deg,#FFFDF8 0%,#FAF3E4 100%)!important;border-color:#DCC69A!important;color:#463828!important}
body.rpt-v2 .rt-name,body.rpt-v2 .rmd-h h3,body.rpt-v2 .rct-h h4{color:#3D3324!important}
body.rpt-v2 .rt-num b,body.rpt-v2 .rct-val{color:#333B48!important}
body.rpt-v2 .rct-y,body.rpt-v2 .rct-xl,body.rpt-v2 .rsel-lab,body.rpt-v2 .rct-lab{color:#6E5C40!important}
body.rpt-v2 .rct-y{font-size:11px!important}
body.rpt-v2 .rmd-foot .rbtn{font-size:13px!important;color:#5C5245!important;background:#FFFDF8!important;border-color:rgba(169,141,87,.5)!important}
body.rpt-v2 .rmd-foot .rbtn:hover{background:#FBF4E3!important;border-color:#C9AE79!important}
body.rpt-v2 .rmd-x{color:#6E5C40!important}

/* ── 窄屏降级 ─────────────────────────────────────────────────────── */
@media (max-width:1080px){
  body.rpt-v2 .journal-shell{padding-left:0!important;margin-top:-20px!important}
  body.rpt-v2.hero-compact .journal-shell{margin-top:10px!important}
  body.rpt-v2 .book-rail{position:static!important;width:auto!important;height:auto!important;margin:0 0 12px!important;pointer-events:auto}
  body.rpt-v2 .book-tabs{position:relative!important;flex-direction:row!important;flex-wrap:wrap!important;padding:0!important;gap:8px!important}
  body.rpt-v2 .book-tab{width:auto!important;height:38px!important;padding:0 16px!important;border-radius:8px!important;border:0!important}
  body.rpt-v2 .book-tab::before{border-radius:8px!important;border-right:1px solid rgba(198,168,112,.78)!important}
  body.rpt-v2 .book-ind{border-radius:8px!important;border-right:1px solid #C9AE79!important}
  body.rpt-v2 .csec{display:block;margin-top:42px!important}
  body.rpt-v2 .cbranch{margin-bottom:24px!important}
  body.rpt-v2 .cbranch:last-child{margin-bottom:0!important}
  body.rpt-v2 .cbranch .cgrid.tiles,body.rpt-v2 .csec>.cgrid.tiles{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(136px,1fr))!important;gap:10px!important}
  body.rpt-v2 .hero{height:440px!important}
  body.rpt-v2 .hero .masthead{max-width:76%!important}
}
@media (max-width:980px){
  body.rpt-v2 .hero{height:370px!important}
  body.rpt-v2 .hero h1{font-size:46px!important}
  body.rpt-v2 .hero .masthead{max-width:82%!important}
  body.rpt-v2 .om-pills{margin-left:0!important}
  body.rpt-v2 .journal-shell{padding-left:0!important}
}
@media (max-width:900px){
  body.rpt-v2 .tops,body.rpt-v2 .stars{grid-template-columns:1fr!important}
}
@media (max-width:760px){
  body.rpt-v2{padding:18px 12px 48px!important}
  body.rpt-v2 .hero{height:300px!important}
  body.rpt-v2 .hero .masthead{padding:28px 24px 0!important;max-width:100%!important}
  body.rpt-v2 .hero h1{font-size:40px!important}
  body.rpt-v2 .journal-page{padding:28px 18px 30px!important}
  body.rpt-v2 .journal-shell{margin-top:-14px!important}
  body.rpt-v2 .stats{gap:10px!important}
  body.rpt-v2 .stats .stat{flex:0 0 calc(50% - 5px)!important;min-width:0!important;padding:8px 10px!important}
  body.rpt-v2 .stats .stat b{font-size:22px!important}
  body.rpt-v2 .stats .stat .k{font-size:11px!important}
  body.rpt-v2 .tops,body.rpt-v2 .stars{grid-template-columns:1fr!important}
  body.rpt-v2 .csec-h{height:104px!important}
  body.rpt-v2 .csec-h .cava{height:104px!important;right:10px!important;bottom:-6px!important}
  body.rpt-v2 .csec-t{left:18px!important;max-width:64%}
  body.rpt-v2 .csec-h .ctitle{font-size:26px!important}
  body.rpt-v2 .om-date{font-size:13.5px!important}
  body.rpt-v2 .ev-d{margin-left:0!important}
  body.rpt-v2 .csub{font-size:16.5px!important}
}
@media print{
  body.rpt-v2{background:#fff!important;padding:0!important;color:#222}
  body.rpt-v2 .hero{height:240px!important;box-shadow:none!important}
  body.rpt-v2 .hero .hscene,body.rpt-v2 .book-rail,body.rpt-v2 #top,body.rpt-v2 .cpin,body.rpt-v2 .hero-fold{display:none!important}
  body.rpt-v2 .journal-shell{margin-top:10px!important;padding-left:0!important}
  body.rpt-v2 .journal-page{box-shadow:none!important;padding:20px!important}
  body.rpt-v2 .csec{display:block}
  body.rpt-v2 .cbranch .cgrid.tiles,body.rpt-v2 .csec>.cgrid.tiles{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(132px,1fr))!important;gap:10px!important}
  body.rpt-v2 .cgrid.tiles .card.tile{break-inside:avoid}
  body.rpt-v2 .slate-card,body.rpt-v2 .tops .top,body.rpt-v2 .evts{print-color-adjust:exact;-webkit-print-color-adjust:exact}
}
@media (prefers-reduced-motion:reduce){
  body.rpt-v2 .hero .hscene{display:none!important}
  body.rpt-v2 .book-ind{transition:none!important}
}
`

/** 2.0 书签滚动、滚动高亮、封面收起；已由旧脚本接管的筛选/关注/弹窗不重复实现。 */
export const REPORT_THEME_SCRIPT = `
(function(){
  var tabs=[].slice.call(document.querySelectorAll('.book-tab'));
  var targets=[];
  for(var i=0;i<tabs.length;i++){
    var href=tabs[i].getAttribute('href');
    var el=href?document.querySelector(href):null;
    if(el) targets.push({tab:tabs[i],el:el});
  }
  var tabBox=tabs.length?tabs[0].parentNode:null;
  var bookInd=tabBox?tabBox.querySelector('.book-ind'):null;
  function activeTab(){
    for(var i=0;i<tabs.length;i++) if(tabs[i].classList.contains('active')) return tabs[i];
    return null;
  }
  function syncBook(){
    if(!tabBox||!bookInd) return;
    var act=activeTab();
    if(!act) return;
    var br=act.getBoundingClientRect();
    var sr=tabBox.getBoundingClientRect();
    var x=br.left-sr.left-tabBox.clientLeft;
    var y=br.top-sr.top-tabBox.clientTop;
    bookInd.style.width=br.width+'px';
    bookInd.style.height=br.height+'px';
    bookInd.style.transform='translate('+x+'px,'+y+'px)';
  }
  function setActive(tab){
    for(var i=0;i<tabs.length;i++) tabs[i].classList.toggle('active',tabs[i]===tab);
    syncBook();
  }
  if(tabBox&&bookInd){
    syncBook();
    tabBox.classList.add('book-ready');
    void bookInd.offsetWidth;
    bookInd.classList.add('ready');
    window.addEventListener('resize',function(){ requestAnimationFrame(syncBook); },{passive:true});
    window.addEventListener('load',function(){ requestAnimationFrame(syncBook); });
    if(document.fonts && document.fonts.ready){
      document.fonts.ready.then(function(){ requestAnimationFrame(syncBook); });
    }
  }
  if(tabs.length && targets.length){
    var lockTab=null,lockTimer=0;
    function unlock(){
      lockTab=null;
      if(lockTimer){ clearTimeout(lockTimer); lockTimer=0; }
    }
    window.addEventListener('scrollend',unlock,{passive:true});
    window.addEventListener('wheel',unlock,{passive:true});
    window.addEventListener('touchstart',unlock,{passive:true});
    tabs.forEach(function(t){
      t.addEventListener('click',function(ev){
        var href=t.getAttribute('href');
        var el=href?document.querySelector(href):null;
        if(!el) return;
        ev.preventDefault();
        lockTab=t;
        if(lockTimer) clearTimeout(lockTimer);
        lockTimer=setTimeout(unlock,1000);
        setActive(t);
        el.scrollIntoView({behavior:'smooth',block:'start'});
      });
    });
    var ticking=false;
    window.addEventListener('scroll',function(){
      if(ticking || lockTab) return;
      ticking=true;
      requestAnimationFrame(function(){
        ticking=false;
        if(lockTab) return;
        var atBottom=window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-4;
        var cur=atBottom?targets[targets.length-1]:targets[0];
        if(!atBottom){
          for(var i=0;i<targets.length;i++){
            if(targets[i].el.getBoundingClientRect().top<=190) cur=targets[i];
          }
        }
        if(cur) setActive(cur.tab);
      });
    },{passive:true});
  }
  var fold=document.getElementById('hero-fold');
  if(fold){
    var KEY='rptHeroCompact';
    var unfold=fold.getAttribute('data-unfold')||'';
    var foldLabel=fold.textContent||'';
    function apply(on){
      document.body.classList.toggle('hero-compact',on);
      fold.textContent=on?unfold:foldLabel;
      fold.setAttribute('aria-expanded',on?'false':'true');
    }
    var saved=false;
    try{ saved=!!(window.localStorage&&window.localStorage.getItem(KEY)==='1'); }catch(err){}
    if(saved) apply(true);
    fold.addEventListener('click',function(){
      var on=!document.body.classList.contains('hero-compact');
      apply(on);
      try{ if(window.localStorage) window.localStorage.setItem(KEY,on?'1':'0'); }catch(err){}
    });
  }
})();
`
