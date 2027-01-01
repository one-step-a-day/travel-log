// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea
// Fork addition for the bag statistics report; copied from the report project's
// own stylesheet and script, with its two embedded images left to the backend.

/** The report's page stylesheet; `{{PAPER}}` and `{{FONT}}` are filled in by the backend. */
export const REPORT_STYLE = `

@font-face{font-family:"GenshinUI";font-weight:100 900;font-display:swap; src:local("HYWenHei-85W"),local("汉仪文黑-85W"),local("HYWenHei 85W"), local("汉仪文黑-85W Heavy"),local("HYWenHei"),local("汉仪文黑"), local("MiSans"),local("HarmonyOS Sans SC"),local("Source Han Sans SC"), local("Noto Sans SC"),local("思源黑体"),local("DengXian"),local("Microsoft YaHei")}
:root{--paper:#F9F6EF;--cream-1:#F1E8D5;--cream-2:#E4D8BE;
 --gold:#C9AE79;--gold-2:#A98D57;--gold-deep:#8A6E3C;--gold-hi:#E9D9B2;
 --ink:#4E4336;--ink-2:#6E6A5E;--ink-3:#9A948A;
 --line:rgba(178,158,120,.42);--line-2:rgba(160,140,105,.16);
 --up:#4E8A5F;--down:#C25341;--shadow:rgba(122,101,68,.15);
 --f:{{FONT}}; --cream-card:#E3D3AF; --f-title:"GenshinUI","Noto Sans SC","Source Han Sans SC","PingFang SC","Microsoft YaHei",sans-serif; --gold-btn:#DCBF85; --gold-orn:#C0AD8D; --ink-soft:#4A5364; --ink-title:#333B48; --page-1:#EFE9DC; --page-2:#E5DDCB; --paper-1:#FEFDFA; --paper-2:#F7F2E8; --paper-3:#F6F2E7; --shadow-2:rgba(122,101,68,.09); --teal:#299072; --teal-deep:#315440}
*{box-sizing:border-box}
body{margin:0;padding:36px 40px 70px;color:var(--ink);font-family:var(--f);
 font-synthesis-weight:none;
 letter-spacing:.02em;-webkit-font-smoothing:antialiased;background:
 url("{{PAPER}}") repeat,
 radial-gradient(1000px 460px at 50% -140px,#FFFCF5 0%,rgba(255,252,245,0) 72%),
 linear-gradient(180deg,#EFE9DC 0%,#E5DDCB 100%);
 background-attachment:fixed,scroll,scroll;min-height:100vh}
.wrap{max-width:1120px;margin:0 auto;position:relative}
/* ★ v3：装裱双线 —— 外粗内细，参照官方活动页的典籍装帧 */
/* ★ 2026-11-30 定稿：长图只留一条纸边（闭合双框+角饰已作废，见 SKILL §3.0b） */
.wrap::before{content:"";position:absolute;inset:-13px;pointer-events:none;z-index:2;
 border:1px solid rgba(169,141,87,.30);border-radius:6px}
.wrap::after{display:none}   /* 内线取消 */
/* ★ v3.2 四角星芒嵌饰：四芒星坐落在框角上，用米色环把框线"咬断"，
   左右各留一段短臂指向内页 —— 与标题饰线同一套星芒语言（类名 fcnr 防冲突） */
.fcnr{display:none}   /* 四角花饰取消（长图上会被稀释成孤立装饰） */
.fcnr::before{content:"";position:absolute;width:11px;height:11px;left:9.5px;top:9.5px;
 background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 1.2 L13.35 10.65 L22.8 12 L13.35 13.35 L12 22.8 L10.65 13.35 L1.2 12 L10.65 10.65 Z' fill='%23B99A63'/%3E%3C/svg%3E") center/11px 11px no-repeat;
 box-shadow:0 0 0 3px #F2EBDB,0 0 0 4px rgba(201,174,121,.34),0 1px 3px rgba(122,101,68,.18);border-radius:50%}

.fcnr.tl{left:-26.5px;top:-26.5px}.fcnr.tr{right:-26.5px;top:-26.5px}
.fcnr.bl{left:-26.5px;bottom:-26.5px}.fcnr.br{right:-26.5px;bottom:-26.5px}
/* 上下长边的中点菱形，让框线有节奏 */
.fmid{display:none}   /* 长边中点菱形取消 */
.fmid.t{left:50%;top:-16.5px;margin-left:-2.5px}
.fmid.b{left:50%;bottom:-16.5px;margin-left:-2.5px}
.hero{position:relative;border-radius:16px;height:344px;margin:0 0 14px;background-color:#EFE9DC;
 box-shadow:0 12px 30px rgba(122,101,68,.15);display:flex;flex-direction:column;justify-content:center;align-items:center;padding:24px 20px 28px;
  background-size:100% 100%;background-position:center;background-repeat:no-repeat}
.hero::before{content:"";position:absolute;inset:0;pointer-events:none;border-radius:16px;
  background:none}
.hero::after{content:"";position:absolute;left:0;right:0;bottom:0;height:80px;
  pointer-events:none;background:none}
.hero .head,.hero .stats,.hero .brief,.hero .eyebrow{position:relative;z-index:1}
.hero .head{padding:0 0 4px}
.hero .stats{margin:0}
/* ★ 2026-12-03 页头美化：四角星饰、眉题、按钮箭头；框线只留页面外框一层（用户嫌框线多） */
.hframe{position:absolute;inset:9px;border:none;border-radius:11px;pointer-events:none;z-index:1;
 background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 L13.7 10.3 L23.4 12 L13.7 13.7 L12 23.4 L10.3 13.7 L0.6 12 L10.3 10.3 Z' fill='%23C9AE79'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 L13.7 10.3 L23.4 12 L13.7 13.7 L12 23.4 L10.3 13.7 L0.6 12 L10.3 10.3 Z' fill='%23C9AE79'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 L13.7 10.3 L23.4 12 L13.7 13.7 L12 23.4 L10.3 13.7 L0.6 12 L10.3 10.3 Z' fill='%23C9AE79'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 L13.7 10.3 L23.4 12 L13.7 13.7 L12 23.4 L10.3 13.7 L0.6 12 L10.3 10.3 Z' fill='%23C9AE79'/%3E%3C/svg%3E");
 background-position:left -6px top -6px,right -6px top -6px,left -6px bottom -6px,right -6px bottom -6px;
 background-repeat:no-repeat;background-size:12px 12px;opacity:.6}
.eyebrow{font-size:10px;letter-spacing:.34em;text-indent:.34em;color:var(--gold-deep);opacity:.72;margin:0 0 9px}
.stat.up::before{content:"\\25B2";font-size:8px;color:var(--up);margin-right:-3px}
.stat.down::before{content:"\\25BC";font-size:8px;color:var(--down);margin-right:-3px}
.stat:hover{transform:translateY(-1px);box-shadow:0 3px 8px var(--shadow-2),inset 0 1px 0 #fff}
/* ★ v2：今日三件事 */
.hero .brief{position:relative;z-index:1;text-align:center;margin:8px 0 16px;
 font-size:12.8px;letter-spacing:.03em;color:#5F5747;
 text-shadow:0 1px 0 rgba(255,255,255,.85)}
.hero .brief b{font-weight:600;color:#3E3627}
.hero .brief i{font-style:normal;color:#B9AE97;margin:0 8px}
/* ★ v2：表头下留白，避免与段头名片粘连 */
thead th{padding-bottom:12px}
.head{text-align:center;padding:6px 0 18px}
.head h1{margin:0;font-size:25px;letter-spacing:.16em;text-indent:.16em;
 filter:drop-shadow(0 1px 0 rgba(255,255,255,.85)) drop-shadow(0 3px 7px rgba(122,97,52,.28));
 background:linear-gradient(180deg,#C6A768 0%,var(--gold-deep) 55%,#7A6134 100%);
 -webkit-background-clip:text;background-clip:text;color:transparent;
 filter:drop-shadow(0 1px 0 rgba(255,255,255,.85)) drop-shadow(0 2px 5px rgba(122,101,68,.28))}
.head .orn{display:flex;align-items:center;justify-content:center;gap:12px;margin:12px 0 10px}
/* ★ v3.3 饰线：回到 1px 单线，两端渐隐（不再叠双线 —— 双线在 3x 下像两根压扁的杠） */
.head .orn i{display:block;height:1px;width:128px;background:none;border:0}
.head .orn i:first-child{background:linear-gradient(90deg,transparent,#C9AE79)}
.head .orn i:last-child{background:linear-gradient(90deg,#C9AE79,transparent)}
.head .orn b{width:22px;height:22px;flex:0 0 auto;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 L13.7 10.3 L23.4 12 L13.7 13.7 L12 23.4 L10.3 13.7 L0.6 12 L10.3 10.3 Z' fill='%23C9AE79'/%3E%3C/svg%3E");background-size:contain;background-repeat:no-repeat;background-position:center}
img.catava{height:66px;width:auto;display:inline-block;vertical-align:middle;filter:drop-shadow(0 2px 3px rgba(90,74,44,.18));
  margin:0 0 0 14px;position:relative;z-index:3;
  filter:drop-shadow(0 1px 2px rgba(90,74,44,.18))}
.head .sub{font-size:12.5px;letter-spacing:.10em;color:var(--ink-3);margin-top:10px}
.head .sub em{color:var(--gold-deep);font-style:normal}
.badges{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:14px 0 4px}
.badge{font-size:12px;padding:4px 13px;border-radius:999px;border:1px solid rgba(178,158,120,.5);
 background:linear-gradient(180deg,#FEFCF7,#F3EBDC);color:var(--gold-deep);
 box-shadow:0 1px 3px rgba(122,101,68,.10)}
.badge b{color:#2F3742}
.badge b.u{color:var(--up)}
.badge b.d{color:var(--down)}
.panel{position:relative;border-radius:16px;overflow:hidden;margin-top:14px;padding:26px 22px 30px;
 background:linear-gradient(180deg,#FEFDFA 0%,#F7F2E8 100%);border:1px solid var(--line);
 box-shadow:0 16px 38px var(--shadow),0 2px 6px rgba(122,101,68,.07),inset 0 1px 0 #fff}
.panel::before{content:"";position:absolute;inset:7px;border:1px solid rgba(178,158,120,.30);
 border-radius:12px;pointer-events:none;z-index:3}
.panel::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:0;
 background:repeating-linear-gradient(0deg,rgba(160,140,105,.022) 0 1px,transparent 1px 3px)}
.cnr{position:absolute;width:16px;height:16px;z-index:4;pointer-events:none;opacity:.85}
.cnr.tl{top:7px;left:7px;border-top:2px solid var(--gold);border-left:2px solid var(--gold);border-top-left-radius:7px}
.cnr.tr{top:7px;right:7px;border-top:2px solid var(--gold);border-right:2px solid var(--gold);border-top-right-radius:7px}
.cnr.bl{bottom:7px;left:7px;border-bottom:2px solid var(--gold);border-left:2px solid var(--gold);border-bottom-left-radius:7px}
.cnr.br{bottom:7px;right:7px;border-bottom:2px solid var(--gold);border-right:2px solid var(--gold);border-bottom-right-radius:7px}
table{width:100%;border-collapse:separate;border-spacing:0;position:relative;z-index:1}
/* ★ v3：表头 —— 去掉逐格投影（相邻 th 阴影叠加会形成竖缝，像 Excel），
   改为整条浅色带 + 底部双线（金 + 浅金），更接近印刷表格 */
thead th{position:sticky;top:1px;z-index:2;padding:15px 8px 13px;font-size:11.5px;font-weight:400;
 letter-spacing:.20em;text-indent:.20em;color:#7A6034;
 background:linear-gradient(180deg,#F7F0DE,#F1E7D0);
 border:0;box-shadow:none}
thead tr{box-shadow:0 1px 0 rgba(169,141,87,.55),0 3px 0 -1px rgba(201,174,121,.22)}
thead th:first-child{width:66px}
thead th:nth-child(2){text-align:left;width:170px}
tbody tr.r{background:linear-gradient(180deg,#FEFDFA,#F8F3E9);box-shadow:0 1px 0 rgba(201,174,121,.26)}
tbody tr.r:hover{box-shadow:inset 3px 0 0 var(--gold),0 1px 0 rgba(201,174,121,.34)}
tbody td{padding:7px 8px;text-align:center;font-size:13px;color:var(--ink);
 font-variant-numeric:tabular-nums;transition:background .18s}
tbody tr.r:hover td{background:rgba(201,174,121,.13)}
td.icon{padding:6px 10px;width:66px}
td.icon .slot{display:block;position:relative;width:46px;height:46px;margin:auto;border-radius:11px;
 background-image:url("data:image/svg+xml,<svg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='-47.3%20-34.9%20194.7%20186.8'%20fill='none'%20stroke='%23D3BC8E'%20stroke-width='6.0'%20stroke-linecap='round'%20stroke-linejoin='round'><path%20d='M-8.89,84.00%20A58.89,58.89%200%200%201%20108.89,84.00%20M108.89,84.00%20A58.89,58.89%200%200%201%2050.00,-18.00%20M50.00,-18.00%20A58.89,58.89%200%200%201%20-8.89,84.00'/></svg>"),linear-gradient(180deg,#FCFAF4 0%,#EEE6D5 100%);
 background-size:46px 46px,auto;background-position:center,center;background-repeat:no-repeat;
 border:1px solid rgba(178,158,120,.52);overflow:hidden;
 box-shadow:0 2px 5px rgba(122,101,68,.18),inset 0 1px 0 #fff;
 transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}
td.icon .slot::before{content:"";position:absolute;inset:0;margin:auto;width:34px;height:34px;z-index:2;
 pointer-events:none;background-image:url("data:image/svg+xml,<svg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='-47.3%20-34.9%20194.7%20186.8'%20fill='none'%20stroke='%23D3BC8E'%20stroke-width='6.0'%20stroke-linecap='round'%20stroke-linejoin='round'><path%20d='M-8.89,84.00%20A58.89,58.89%200%200%201%20108.89,84.00%20M108.89,84.00%20A58.89,58.89%200%200%201%2050.00,-18.00%20M50.00,-18.00%20A58.89,58.89%200%200%201%20-8.89,84.00'/></svg>");
 background-size:contain;background-repeat:no-repeat;background-position:center;
 mix-blend-mode:multiply;opacity:.34;transition:opacity .18s ease}
td.icon .slot::after{content:"";position:absolute;inset:0;border-radius:10px;z-index:3;
 background:linear-gradient(180deg,rgba(255,255,255,.16),transparent 55%)}
td.icon img{position:absolute;width:100%;height:100%;left:0;top:0;object-fit:cover;display:block;border-radius:10px;z-index:1}
td.icon .slot i.noicon{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;
 font-style:normal;font-size:19px;color:#BEB4A0;z-index:1}
td.icon .slot i.noicon{touch-action:none}
tbody tr.r:hover td.icon .slot{transform:translateY(-1px) scale(1.09);border-color:var(--gold-2);
 box-shadow:0 0 0 1px rgba(169,141,87,.45),0 6px 14px rgba(122,101,68,.24)}
tbody tr.r:hover td.icon .slot::before{opacity:.62}
td.name{text-align:left;font-size:13.5px;color:#333B48}
td.rd{font-size:13px;color:var(--ink-2)}
/* ★ v2：上次数量是校验数据，降一级，让「本次」先入眼 */
td.num.old{font-size:12px;color:#9C9484}
/* ★ v2：95% 预警改为数字着色 + 点线下划线，去掉第二个元素 */
.near-num{color:#A8761F}
/* ★ v2.1：满 —— 同一通道的强一级：砖红 + 实线 + 加粗 */
.cap-num{color:#B04A2A;font-weight:600}
td.rd.up{color:var(--up)}td.rd.down{color:var(--down)}
td.tot{width:96px}
.pill{display:inline-block;position:relative;overflow:hidden;min-width:72px;padding:3px 11px 5px;border-radius:999px;
 font-size:12.5px;border:1px solid transparent}
/* ★ v3：幅度条已移除 —— 小数值时只留一小段，视觉上像印刷瑕疵；
   量级已由「数字 + 颜色 + 徽章」承担，不需要第四个编码通道 */
.pill::before{font-size:9px;margin-right:5px;opacity:.92}
/* ★ 封顶提醒（2026-10-20 用户指定）：本次数量达到上限（矿物/木材 99,999，其余 9,999）时显示 */
.cap{display:inline-block;margin-left:6px;padding:1px 7px;font-size:10.5px;line-height:1.5;
  color:#8A5A18;background:rgba(216,160,74,.20);border:1px solid rgba(200,140,60,.55);
  border-radius:999px;letter-spacing:.06em;vertical-align:1px;
  box-shadow:0 1px 2px rgba(122,101,68,.10)}
tbody tr.r:hover .cap{background:rgba(216,160,74,.34)}
.cap-samp{color:#B04A2A;font-weight:600}
.near-samp{color:#A8761F;font-weight:400}
.warn{display:inline-block;margin-left:7px;padding:1px 8px;font-size:11px;line-height:1.55;letter-spacing:.02em;
  color:#8A6A2E;background:rgba(216,160,74,.16);border:1px solid rgba(200,140,60,.42);
  border-radius:999px;letter-spacing:.06em;vertical-align:1px}
tbody tr.r:hover .warn{background:rgba(216,160,74,.22)}
/* ★ 2026-10-22：特色料理行——角色表情 + 名片淡底（行高不变） */
.stkbox{display:inline-flex;align-items:center;justify-content:center;width:46px;height:40px;
  vertical-align:middle;margin-right:8px;flex:0 0 auto}
.stk{max-height:36px;max-width:44px;height:auto;width:auto;display:block;
  border:none;border-radius:0;background:none;filter:drop-shadow(0 1px 2px rgba(90,70,40,.20))}
tr.r.sp{background-image:none;background-size:100% 100%,100% 100%;background-repeat:no-repeat}
tr.r.sp:hover{filter:brightness(1.03)}
tr.r.sp td.num,tr.r.sp td.delta{text-shadow:0 1px 0 rgba(255,255,255,.85),0 0 6px rgba(255,255,255,.55)}
.spname{display:inline-block;padding:2px 11px;font-size:12px;line-height:1.5;letter-spacing:.06em;
  color:var(--gold-deep);background:rgba(255,252,246,.88);border:1px solid rgba(201,174,121,.45);
  border-radius:999px;box-shadow:0 1px 3px rgba(90,74,44,.14);vertical-align:middle;white-space:nowrap}
td.name{white-space:nowrap;min-width:250px}
.pill.up::before{content:"\\25B2"}
.pill.down::before{content:"\\25BC"}
.pill.up{color:#3E7A4E;background:linear-gradient(180deg,rgba(78,138,95,.17),rgba(78,138,95,.11));
 border-color:rgba(78,138,95,.36);box-shadow:inset 0 1px 0 rgba(255,255,255,.55)}
.pill.down{color:#B24A38;background:linear-gradient(180deg,rgba(194,83,65,.16),rgba(194,83,65,.10));
 border-color:rgba(194,83,65,.36);box-shadow:inset 0 1px 0 rgba(255,255,255,.55)}
tbody tr.r:hover .pill.up{box-shadow:0 0 10px rgba(78,138,95,.24)}
tbody tr.r:hover .pill.down{box-shadow:0 0 10px rgba(194,83,65,.22)}
tr.cat td{padding:0;position:relative;text-align:left;border-top:1px solid var(--line);border-bottom:1px solid rgba(178,158,120,.22);
 background:linear-gradient(90deg,rgba(201,174,121,.30),rgba(201,174,121,.09) 50%,rgba(201,174,121,.02))}
/* ★ v3.1：名片底图为主体（用户否决了「压成淡底纹」）——
   只保留一层极轻的通透渐变，保证右侧文字不糊；左侧仍立分类色竖条 */
tr.cat td{padding-left:22px;height:84px;border-top:1px solid var(--ccm);border-bottom:1px solid var(--ccm);
  background-image:linear-gradient(90deg,rgba(252,249,242,.06) 0%,rgba(252,249,242,.10) 45%,rgba(252,249,242,.34) 100%),
                   var(--secbg);
  background-size:100% 100%,100% 100%;background-repeat:no-repeat;
  background-position:center,center}
/* ★ 2026-11-30 用户：去掉左侧 6px 实色竖条（像 App 标签指示器）
   → 类别标识改用「横向分隔线」，符合纸面排版的章节逻辑 */
tr.cat td{border-top:2px solid var(--ccm)!important}
tr.gap td{height:14px;padding:0;border:0;background:transparent;box-shadow:none}tr.gap:hover td{background:transparent}
/* 2026-10-11 修复：原 .catband 用 absolute 定位，但 td 的 relative 在表格布局中未生效，
   导致 7 段色带上溯到 .panel 全高叠成一条贯穿红竖线 → 改为 border-left 实现，不依赖定位 */
tr.cat .catname{display:inline-block;vertical-align:middle;margin-left:12px;padding:7px 18px;font-size:19px;letter-spacing:.14em;color:var(--gold-deep);
  background:rgba(255,252,246,.86);border:1px solid rgba(201,174,121,.48);border-radius:999px;
  box-shadow:0 1px 4px rgba(90,74,44,.14);text-shadow:0 1px 0 rgba(255,255,255,.7)}

tr.cat .catnum{float:right;margin:22px 26px 0 0;padding:0 0 0 14px;font-size:11.5px;letter-spacing:.14em;color:#6E6450;
  border-left:1px solid rgba(169,141,87,.42);text-shadow:0 1px 0 rgba(255,255,255,.8)}
.hl{margin-top:20px;display:flex;gap:14px;flex-wrap:wrap}
.hl .box{flex:1 1 320px;border-radius:14px;padding:14px 16px;border:1px solid var(--line);
 background:linear-gradient(180deg,#FEFDFA,#F6F1E6);box-shadow:0 8px 20px rgba(122,101,68,.10)}
.hl .box h3{margin:0 0 8px;font-size:12.5px;font-weight:400;letter-spacing:.14em;color:var(--gold-deep)}
.hl .li{display:flex;justify-content:space-between;align-items:center;font-size:13px;padding:3px 0;color:var(--ink)}
.hl .li b{font-weight:400}
.hl .li .u{color:var(--up)}.hl .li .d{color:var(--down)}
.hl .li .cat{display:inline-block;min-width:34px;text-align:center;font-size:10.5px;line-height:1.5;
 padding:0 6px;border-radius:999px;margin-right:7px;border:1px solid currentColor;opacity:.9;
 font-style:normal;vertical-align:1px}
/* 快照区间这一行在页头上方（.topmeta），页脚只留图例与提示 */
.topmeta{text-align:center;font-size:11.5px;letter-spacing:.06em;color:var(--ink-3);line-height:1.9;margin:0 0 12px}
.topmeta .fhint{margin:2px 0 0;font-size:10.5px;opacity:.82;letter-spacing:.08em}
/* ★ v3：页脚改为「版权页」结构 —— 细线开篇、图例两行、版本单独收尾 */
.foot{margin-top:26px;padding-top:4px;text-align:center;font-size:11.5px;letter-spacing:.06em;color:var(--ink-3);line-height:1.9;position:relative}
.foot::before{content:"";position:absolute;top:-14px;left:12%;right:12%;height:1px;
 background:linear-gradient(90deg,rgba(169,141,87,0) 0%,rgba(169,141,87,.34) 22%,rgba(169,141,87,.34) 78%,rgba(169,141,87,0) 100%)}
.foot .fmeta{margin:6px 0 0}
.foot .flegend{display:flex;flex-direction:column;gap:5px;align-items:center;margin:11px 0 9px}
.foot .flegend span{font-size:11px;letter-spacing:.05em;color:#7E7460}
.foot .fhint{margin:2px 0 0;font-size:10.5px;opacity:.82;letter-spacing:.08em}
.foot .fver{margin:12px 0 0;font-size:9.5px;letter-spacing:.16em;opacity:.55}
.foot b{color:var(--gold-deep);font-weight:400}

/* ==== 每日表专属（筛选/钉住/回顶/品牌页脚/动效）==== */
html{scroll-behavior:smooth}
.nethero{position:relative;z-index:1;text-align:center;margin:8px 0 12px;line-height:1}
.nethero .lbl{display:block;margin-top:18px;font-size:11px;letter-spacing:.30em;text-indent:.30em;color:var(--ink-2);opacity:.9}
.nethero .num{display:inline-block;margin-top:14px;font-family:var(--f-num);font-size:46px;letter-spacing:.01em;
 background:linear-gradient(180deg,#6A5A45,#3A3125 70%);
 -webkit-background-clip:text;background-clip:text;color:transparent;
 filter:drop-shadow(0 1px 0 rgba(255,255,255,.9)) drop-shadow(0 4px 10px rgba(60,50,35,.16))}
.nethero .arw{display:inline-block;margin-right:10px;font-size:27px;vertical-align:9px}
.nethero.up .arw{color:var(--up)}
.nethero.down .arw{color:var(--down)}
.stats{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:auto 0 26px;padding:0 30px}
.stat{display:flex;align-items:center;gap:9px;padding:9px 20px;border-radius:999px; background:linear-gradient(180deg,#FCFAF5,#F1EADC); border:1px solid var(--line);font-size:12.5px;color:var(--ink-2); letter-spacing:.08em;font-family:var(--f-body);cursor:pointer; box-shadow:0 1px 3px var(--shadow-2),inset 0 1px 0 #fff;transition:all .18s ease}
.stat.plain{cursor:default}
.stat b{font-family:var(--f-num);font-size:15px;font-weight:400;color:var(--gold-deep)}
.stat.up.on{color:#33553F;background:linear-gradient(180deg,#E4EEDF,#CFE2D2);border-color:var(--up)}
.stat.up.on b{color:var(--up)}
.stat.down.on{color:#7A3427;background:linear-gradient(180deg,#F2DED9,#E7C8C0);border-color:var(--down)}
.stat.down.on b{color:var(--down)}
.stat.up b{color:var(--up)}
.stat.down b{color:var(--down)}
.stat.net.up b{color:var(--up)}
.stat.net.down b{color:var(--down)}
.stat .unit{font-size:10.5px;color:var(--ink-3);margin-left:2px;letter-spacing:.05em}
tr.pin td{background:rgba(201,174,121,.20)!important}
tr.pin{box-shadow:inset 3px 0 0 var(--gold-2)}
tbody tr.hide{display:none}
.foot .brand{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 7px}
.foot .brand i{display:block;height:1px;width:72px}
.foot .brand i:first-child{background:linear-gradient(90deg,transparent,#DDCFA8)}
.foot .brand i:last-child{background:linear-gradient(90deg,#DDCFA8,transparent)}
.foot .brand b{width:15px;height:15px;flex:0 0 auto;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 L13.7 10.3 L23.4 12 L13.7 13.7 L12 23.4 L10.3 13.7 L0.6 12 L10.3 10.3 Z' fill='%23C9AE79'/%3E%3C/svg%3E");background-size:contain;background-repeat:no-repeat;background-position:center;opacity:.85}
.foot .up{color:var(--up)}
.foot .down{color:var(--down)}
#top{position:fixed;right:26px;bottom:26px;width:44px;height:44px;border-radius:50%; display:none;align-items:center;justify-content:center;cursor:pointer;z-index:9; background:linear-gradient(180deg,#FCFAF5,#EFE8D9);border:1px solid var(--line); color:var(--gold-deep);font-size:15px;backdrop-filter:blur(6px); box-shadow:0 6px 16px rgba(122,101,68,.20);transition:transform .18s ease}
#top:hover{transform:translateY(-2px)}
#top.show{display:flex}
.count{display:inline-flex;align-items:center;gap:7px;margin-top:10px;padding:0; font-size:12.5px;letter-spacing:.20em;color:#6B5F4A}
.count b{font-family:var(--f-num);font-size:15.5px;font-weight:600;color:var(--gold-deep)}
.stats{animation-delay:.05s}
@keyframes rise{from{opacity:0;transform:translateY(14px)}
to{opacity:1;transform:none}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@media (max-width:640px){.head h1{font-size:19px;letter-spacing:.16em;text-indent:.16em}
.stat{padding:7px 14px;font-size:11.5px}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
@media print{body{background:#fff;color:#222;padding:0}
.stats{display:none}}
`

/** The card layout's own styles, which must follow the page stylesheet. */
export const REPORT_CARD_STYLE = `
<style>
/* ════════════════════════════════════════════════════════════════════════
   卡片版样式 v2 · 2026-12-05 大改（用户要求「像原神官方亲自做的、像被官方点赞的作品」）
   ── 保留（已定案，不得回退）：
      5 列网格 / 段头 84px 名片条 + 立绘 66px + 段名 19 号金色胶囊 /
      图标必须带卡片底托（不用官方透明图）/ 满·预警徽记在卡片右上角 /
      特色料理表情包 + 右下角色名牌 / 本段合计只给前 7 段 /
      养成材料 → 道具 → 货币 相邻 / 只列有变化的物品
   ── 本轮改动：
      ① 页头加高到 380px，四枚「数据牌」跨出页头下沿；日期行改金色小牌
      ② 新增深色「数据总览」带（变化之最 / 近 N 日变化项数 / 分类构成）
      ③ 卡片改官方背包格：金色描边 + 双层图标框 + 库存水位条 + 悬停抬升
      ④ 本段合计加「增/减比例条」；页脚加装帧
   ⚠️ 本块必须整体位于样式表末尾（templates/capture_report.css 之后），
      前移会被基础样式覆盖回旧观感。
   ════════════════════════════════════════════════════════════════════════ */
.cwrap{max-width:1180px;margin:0 auto;padding:0 18px 40px}
.csec{margin:26px 0 0}
.cgrid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
@media(max-width:900px){.cgrid{grid-template-columns:repeat(2,minmax(0,1fr))}}
.card.hide{display:none}
.cmore{margin:10px 0 0;font-size:12.5px;color:#9A8C72}

/* ── 段头：名片条原样（84px / 立绘 66 / 段名 19 号），只把右侧计数做成数字牌 ── */
.csec-h{position:relative;display:flex;align-items:center;height:84px;border-radius:10px;
        overflow:hidden;margin:0 0 6px;
        border-top:2px solid var(--ccm);border-bottom:1px solid var(--ccm);
        background-image:linear-gradient(90deg,rgba(252,249,242,.06) 0%,rgba(252,249,242,.10) 45%,rgba(252,249,242,.34) 100%),var(--secbg);
        background-size:cover,cover;background-position:center,center}
.csec-h .cava{height:66px;width:auto;margin-left:14px;position:relative;z-index:3;
              filter:drop-shadow(0 2px 3px rgba(90,74,44,.18))}
.csec-h .ctitle{position:relative;display:inline-block;margin-left:12px;padding:7px 20px;font-size:19px;
                letter-spacing:.16em;color:var(--gold-deep);
                background:linear-gradient(180deg,rgba(255,253,248,.95),rgba(250,243,228,.88));
                border:1px solid rgba(201,174,121,.55);border-radius:999px;
                box-shadow:0 1px 3px rgba(150,125,70,.17),inset 0 1px 0 #fff}
.csec-h.plain{background-image:linear-gradient(90deg,var(--ccm),rgba(255,255,255,.55) 70%)}
.csec-h .ccnt{margin-left:auto;margin-right:24px;padding:4px 13px;font-size:12px;
              letter-spacing:.12em;color:#6E6450;background:rgba(255,252,246,.78);
              border:1px solid rgba(169,141,87,.34);border-radius:999px;
              text-shadow:0 1px 0 rgba(255,255,255,.8)}

/* ── 区域特产的国家小段标题 ── */
.csub{display:flex;align-items:center;gap:8px;margin:16px 0 9px;font-size:13.5px;font-weight:800;
      color:#5C5245;letter-spacing:.1em}
.csub::before{content:"";width:4px;height:14px;border-radius:2px;background:var(--cc,#C0AD8D)}
.csub.has-ico::before{display:none}
.csub-ico{width:26px;height:26px;object-fit:contain;flex:0 0 26px;
          filter:drop-shadow(0 1px 1px rgba(90,74,44,.18))}
.csub em{font-style:normal;font-size:11.5px;font-weight:600;color:#A2957C}
.csub::after{content:"";flex:1;height:1px;
             background:linear-gradient(90deg,rgba(169,141,87,.35),rgba(169,141,87,0))}

/* ── 本段合计：两个胶囊 + 增/减比例条 ── */
.csum{margin:0 0 10px;display:flex;align-items:center;gap:8px;font-size:12px;padding-left:2px}
.csum .inc,.csum .dec,.csum .zero{font-weight:800;padding:2px 10px;border-radius:100px;
                                  letter-spacing:.3px;white-space:nowrap}
.csum .inc{color:#2E7D4F;background:rgba(46,139,87,.10);border:1px solid rgba(46,139,87,.22)}
.csum .dec{color:#B23A2C;background:rgba(192,57,43,.09);border:1px solid rgba(192,57,43,.20)}
.csum .zero{color:#B9AF9B;background:rgba(255,255,255,.55);border:1px solid rgba(0,0,0,.07)}
.csum .csum-bar{position:relative;flex:1;max-width:280px;height:10px;border-radius:6px;margin-left:8px;
                background:linear-gradient(180deg,rgba(255,255,255,.78),rgba(244,236,219,.78));
                box-shadow:inset 0 1px 2px rgba(122,101,68,.18),0 0 0 1px rgba(201,174,121,.36);
                display:flex}
.csum .csum-bar i{display:block;height:100%}
.csum .csum-bar i.up{background:linear-gradient(180deg,#C2D8C6 0%,#7FA98C 100%);border-radius:6px 0 0 6px;
                box-shadow:inset 0 1px 0 rgba(255,255,255,.55)}
.csum .csum-bar i.dn{background:linear-gradient(180deg,#E2BEB2 0%,#B97A69 100%);border-radius:0 6px 6px 0;
                box-shadow:inset 0 1px 0 rgba(255,255,255,.45)}
.csum .csum-bar::after{content:"";position:absolute;left:var(--split,50%);top:50%;
                width:9px;height:9px;margin:-4.5px 0 0 -4.5px;transform:rotate(45deg);
                background:#FFFDF7;box-shadow:0 0 0 1.5px #C9AE79,0 1px 2px rgba(122,101,68,.30)}

/* ── 卡片：官方背包格 ── */
.card{position:relative;display:flex;align-items:center;gap:11px;padding:10px 12px 14px;
      border-radius:12px;min-height:70px;cursor:pointer;
      background:linear-gradient(180deg,#FFFEFB 0%,#FBF6EA 100%);
      border:1px solid #E6D9BE;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.95),0 2px 6px rgba(122,101,68,.09);
      transition:transform .16s ease,box-shadow .16s ease,border-color .16s ease}
.card:hover{transform:translateY(-1px);border-color:#D3B77C;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.95),0 8px 18px rgba(122,101,68,.16)}
.card.pin{border-color:#C9AE79;background:linear-gradient(180deg,#FFF9E8 0%,#F7ECD2 100%);
      box-shadow:inset 0 0 0 2px #DCC38F,0 6px 14px rgba(122,101,68,.16)}
.card .cico{position:relative;width:52px;height:52px;flex:0 0 52px;border-radius:13px;overflow:hidden;
      background:linear-gradient(160deg,#FBF7EC 0%,#EFE8D8 100%);
      box-shadow:0 0 0 1px #DFD0B0,0 0 0 3px #FFFDF7,0 3px 8px rgba(122,102,70,.20)}
.card .cico img{width:100%;height:100%;object-fit:cover;display:block}
.card .cmeta{min-width:0;flex:1}
.card .cname{font-size:13px;font-weight:600;color:#4A5364;line-height:1.3;
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card:has(.bdg) .cname{padding-right:26px}
.card.chefcard .cname{padding-right:0}
.card .cnum{display:flex;align-items:baseline;flex-wrap:wrap;gap:1px 5px;margin-top:1px;font-size:17px;
      font-weight:800;color:#333B48;line-height:1.3;letter-spacing:.2px;white-space:nowrap;
      font-variant-numeric:tabular-nums}
/* 摩拉这类 9 位以上的长数字：缩一号字，仍放不下时增减胶囊自动换到第二行 */
.card .cnum.long{font-size:15px}
.card .cnum i{font-style:normal;font-size:10.5px;font-weight:700;padding:1px 5px;border-radius:100px;
      letter-spacing:0;display:inline-block;position:relative;top:-2px}
.card .cnum i.up{color:#2C7350;background:rgba(46,139,87,.10);box-shadow:inset 0 0 0 1px rgba(46,139,87,.20)}
.card .cnum i.down{color:#9B3A2D;background:rgba(192,57,43,.09);box-shadow:inset 0 0 0 1px rgba(192,57,43,.18)}
/* 库存水位条：现有量 / 该类上限，≥95% 红、≥70% 金 */
.card .cbar{position:absolute;left:12px;right:12px;bottom:6px;height:3px;border-radius:2px;
      background:rgba(169,141,87,.16);overflow:hidden}
.card .cbar i{display:block;height:100%;border-radius:2px;
      background:linear-gradient(90deg,#C2D8C6,#7FA98C)}
.card .cbar i.mid{background:linear-gradient(90deg,#EBD5A6,#C9A263)}
.card .cbar i.hi{background:linear-gradient(90deg,#E2BEB2,#B97A69)}
.card.chefcard .cbar{display:none}

/* 满仓 / 预警 徽记：卡片右上角 */
.bdg{font-style:normal;font-size:9.5px;font-weight:800;padding:1px 5px;border-radius:5px;letter-spacing:.5px}
.bdg.cap{background:#F6D8D8;color:#A32A1D;box-shadow:inset 0 0 0 1px rgba(163,42,29,.22)}
.bdg.warn{background:#FBEFD2;color:#8A6A18;box-shadow:inset 0 0 0 1px rgba(138,106,24,.22)}
.card .cnum .bdg{position:absolute;right:7px;top:7px;margin:0;z-index:2;line-height:1.35}
.card.chefcard .cnum .bdg{right:58px}

/* 特色料理：表情包右上 + 角色名牌右下 */
.card.chefcard{min-height:86px;padding:9px 64px 13px 12px}
/* 特色料理卡右侧要让出 64px 给表情包和名牌，数字区很窄：字号与胶囊各收一档，避免胶囊被挤到第二行 */
.card.chefcard .cnum{font-size:16px}
.card.chefcard .cnum i{font-size:10px;padding:1px 4px}
.card.chefcard img.badge-chef{position:absolute;right:8px;top:6px;transform:none;height:46px;width:auto;
      border:none;border-radius:0;filter:drop-shadow(0 1px 2px rgba(90,74,44,.22))}
.card.chefcard img.badge-chef.fb{height:36px;width:36px;border-radius:50%;object-fit:cover;filter:none;
      box-shadow:0 1px 3px rgba(90,74,44,.25),0 0 0 2px rgba(255,255,255,.85)}
.card.chefcard .cchef{position:absolute;right:7px;bottom:7px;width:54px;margin:0;text-align:center;
      font-size:10.5px;font-weight:800;color:#6B4E22;letter-spacing:.02em;line-height:1.5;padding:0 2px;
      background:linear-gradient(180deg,#FFF8E8,#FBEBCA);border:1px solid rgba(201,174,121,.6);
      border-radius:7px;box-shadow:inset 0 1px 0 rgba(255,255,255,.75)}
.card.chefcard .cname{white-space:normal;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;
      -webkit-box-orient:vertical;font-size:12.5px;line-height:1.24;letter-spacing:-.01em}

/* ── 页头：画外左题右注刊眉 + 480px 动态画面 + 数据牌跨出下沿 ── */
.masthead{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;
      margin:0 0 16px;padding:0 4px}
.masthead .htitle{position:static;transform:none;display:flex;flex-direction:column;
      align-items:flex-start;padding:0;margin:0;background:none;border:none;
      box-shadow:none;border-radius:0;white-space:nowrap}
.masthead .htitle .eyebrow{position:relative;z-index:1;margin:0 0 3px;font-size:10px;
      letter-spacing:.26em;text-indent:0;color:#A78B55;opacity:1;line-height:1.3;
      display:flex;align-items:center;gap:10px}
.masthead .htitle .eyebrow::after{content:"";display:block;width:54px;height:1px;
      background:linear-gradient(90deg,#C9AE79,rgba(201,174,121,0))}
.masthead .htitle .head{position:relative;z-index:1;padding:0}
.masthead .htitle .head h1{font-size:30px;line-height:1.25;letter-spacing:.14em;text-indent:0}
.masthead .htitle .orn{display:none}
.masthead .topmeta{margin:0;text-align:right;font-size:11px;color:#857A67;letter-spacing:.04em;
      line-height:1.5;padding-bottom:4px}
.hero{position:relative;height:480px;margin:0 0 60px;border-radius:18px;overflow:visible;
      box-shadow:0 14px 34px rgba(122,101,68,.20),0 0 0 1px rgba(201,174,121,.6)}
.hero::before{border-radius:18px}
.hero::after{height:110px}
.head h1{font-size:34px;letter-spacing:.2em;text-indent:.2em;
      background:linear-gradient(180deg,#D2B272 0%,#9A7A42 48%,#6E5528 100%);
      -webkit-background-clip:text;background-clip:text;color:transparent;
      filter:drop-shadow(0 1px 0 rgba(255,255,255,.9)) drop-shadow(0 3px 8px rgba(122,101,68,.32))}
.head .orn{margin:14px 0 12px}
.head .count{display:inline-block;padding:4px 16px;font-size:13px;letter-spacing:.14em;color:#7A6A45;
      background:linear-gradient(180deg,rgba(255,253,248,.92),rgba(248,240,222,.86));
      border:1px solid rgba(201,174,121,.5);border-radius:999px;
      box-shadow:0 1px 3px rgba(150,125,70,.15),inset 0 1px 0 #fff}
.hero .brief{margin:12px 0 0;font-size:13px}
.hero .stats{position:absolute;left:0;right:0;bottom:-36px;margin:0;padding:0;z-index:5;
      display:flex;flex-wrap:nowrap;justify-content:center;gap:14px}
.stat{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;
      min-width:134px;padding:9px 20px 8px;border-radius:13px;cursor:pointer;
      background:linear-gradient(180deg,#FFFEFB 0%,#F6EEDC 100%);
      border:1px solid #E0D0AC;
      box-shadow:0 8px 20px rgba(122,101,68,.20),inset 0 1px 0 #fff;
      font-family:var(--f);letter-spacing:.14em;transition:transform .18s ease,box-shadow .18s ease}
.stat::before,.stat.up::before,.stat.down::before{content:"";position:absolute;inset:4px;margin:0;
      border:1px solid rgba(201,174,121,.30);border-radius:9px;pointer-events:none;font-size:0}
.stat .k{display:flex;align-items:center;gap:6px;font-size:11.5px;color:#8A7B5E}
.stat .k::before{content:"";width:6px;height:6px;flex:0 0 6px;transform:rotate(45deg);background:#C9AE79}
.stat.up .k::before{background:#4E9E6C}
.stat.down .k::before{background:#C25341}
.stat .v{display:flex;align-items:baseline;gap:3px}
.stat b{font-family:var(--f);font-size:24px;font-weight:800;color:#8A6E3C;letter-spacing:0;
      line-height:1.15;font-variant-numeric:tabular-nums}
.stat .unit{font-size:10.5px;color:#A2957C;letter-spacing:.05em}
.stat.up b{color:#2C7350}
.stat.down b{color:#9B3A2D}
.stat.plain{cursor:default}
.stat.on,.stat.up.on,.stat.down.on{background:linear-gradient(180deg,#F8E7BC 0%,#E6C98A 100%);
      border-color:#C9AE79;box-shadow:0 8px 20px rgba(122,101,68,.24),inset 0 1px 0 rgba(255,255,255,.75)}
.stat.on::before,.stat.up.on::before,.stat.down.on::before{border-color:rgba(255,255,255,.6)}
.stat.on b,.stat.up.on b,.stat.down.on b{color:#6B4E22}
.stat:hover{transform:translateY(-2px);box-shadow:0 12px 24px rgba(122,101,68,.24),inset 0 1px 0 #fff}

/* ── 数据总览：浅色镶金面板（2026-12-05 用户「颜色和整体不搭」后由深色改浅）──
   与卡片、页头同一套奶油金：面板底比卡片略深一档，保证仍是视觉焦点但不再是异色块 */
.dash{position:relative;display:grid;grid-template-columns:1.3fr 1fr 1fr;
      margin:0 0 4px;padding:18px 8px 16px;border-radius:16px;
      background:linear-gradient(180deg,#FDF9F0 0%,#F4EAD6 100%);
      border:1px solid #E2D2B0;
      box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 6px 18px rgba(122,101,68,.12)}
.dash::before{content:"";position:absolute;inset:6px;border:1px solid rgba(201,174,121,.30);
      border-radius:11px;pointer-events:none}
.dash::after{content:"";position:absolute;inset:0;pointer-events:none;
      background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 0.6 L13.7 10.3 L23.4 12 L13.7 13.7 L12 23.4 L10.3 13.7 L0.6 12 L10.3 10.3 Z' fill='%23C9AE79'/%3E%3C/svg%3E");
      background-position:left 9px top 9px,right 9px top 9px,left 9px bottom 9px,right 9px bottom 9px;
      background-repeat:no-repeat;background-size:11px 11px;opacity:.9}
.dcol{position:relative;min-width:0;padding:2px 18px 0}
.dcol+.dcol::before{content:"";position:absolute;left:0;top:4px;bottom:2px;width:1px;
      background:linear-gradient(180deg,rgba(169,141,87,0),rgba(169,141,87,.34),rgba(169,141,87,0))}
.dh{display:flex;align-items:center;gap:14px;margin:0 0 14px}
.dh b{display:flex;align-items:center;gap:9px;font-size:16px;font-weight:800;color:#8A6E3C;letter-spacing:.14em}
.dh b::before{content:"";width:7px;height:7px;flex:0 0 7px;transform:rotate(45deg);background:#C9AE79}
.dh span{font-size:13px;color:#9E8F72;letter-spacing:.04em}
.dh .ev-ar{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#8A6E3C;
  letter-spacing:.02em;white-space:nowrap;line-height:1.2}
.dh .ev-ar.chg{color:#7A6234;font-weight:700;letter-spacing:.02em}
.dh-note{position:relative;margin-left:auto;flex:0 0 auto;align-self:center;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border-radius:50%;border:1px solid rgba(180,149,102,.75);background:rgba(255,252,244,.7);color:#8A6E3C;font-family:inherit;font-size:10.5px;font-weight:800;line-height:1;letter-spacing:0;cursor:help;outline:none}
.dh-note::before{content:"";position:absolute;right:4px;top:calc(100% + 1px);border:5px solid transparent;border-bottom-color:#3B3428;opacity:0;visibility:hidden;transition:opacity .15s ease,visibility .15s;z-index:21}
.dh-note::after{content:attr(data-tip);position:absolute;right:-4px;top:calc(100% + 10px);z-index:20;width:238px;padding:8px 10px;border-radius:9px;background:#3B3428;color:#F7F1E3;font-size:11.5px;font-weight:500;line-height:1.6;letter-spacing:.02em;text-align:left;white-space:normal;box-shadow:0 6px 18px rgba(50,38,18,.28);opacity:0;visibility:hidden;transform:translateY(-3px);transition:opacity .15s ease,transform .15s ease,visibility .15s;pointer-events:none}
.dh-note:hover::before,.dh-note:hover::after,.dh-note:focus::before,.dh-note:focus::after{opacity:1;visibility:visible;transform:translateY(0)}
.dh-note:focus-visible{box-shadow:0 0 0 2px rgba(201,174,121,.5)}
.stars{display:flex;gap:12px}
.star{flex:1;min-width:0;display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:12px;
      background:linear-gradient(180deg,#FFFFFF 0%,#FBF6EA 100%);
      border:1px solid #E9DDC4;box-shadow:0 2px 6px rgba(122,101,68,.08)}
.star .sico{width:64px;height:64px;flex:0 0 64px;border-radius:14px;overflow:hidden;
      box-shadow:0 0 0 1px #DFD0B0,0 0 0 3px #FFFDF7,0 3px 8px rgba(122,102,70,.20)}
.star .sico img{width:100%;height:100%;object-fit:cover;display:block}
.star .smeta{min-width:0;flex:1}
.star .sk{font-size:10.5px;letter-spacing:.14em;color:#A2957C}
.star .sn{font-size:14.5px;font-weight:700;color:#333B48;line-height:1.3;
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.star .sv{font-size:21px;font-weight:800;line-height:1.25;letter-spacing:.3px;
      font-variant-numeric:tabular-nums}
.star.up .sv{color:#2C7350}
.star.dn .sv{color:#9B3A2D}
.star .sv small{margin-left:7px;font-size:10.5px;font-weight:600;color:#A2957C;letter-spacing:.06em}
/* 消耗去向：堆叠条 + 图例（2026-12-05 替换原「近 4 日」趋势柱） */
.sink{display:flex;flex-direction:column;justify-content:center;gap:14px;padding:2px 0 4px;height:100%}
.sink-bar{display:flex;gap:2px;height:18px;border-radius:9px;overflow:hidden;
      background:linear-gradient(180deg,rgba(255,255,255,.78),rgba(244,236,219,.78));
      box-shadow:inset 0 1px 2px rgba(122,101,68,.14),0 0 0 1px rgba(201,174,121,.30)}
.sink-bar i{display:block;height:100%;background:var(--sc,#C9AE79);
      background:linear-gradient(180deg,rgba(255,255,255,.30) 0%,rgba(255,255,255,0) 60%),var(--sc,#C9AE79);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.sink-legend{display:flex;flex-wrap:wrap;gap:7px 16px;font-size:11px;color:#5C5245}
.sink-legend .chip{display:inline-flex;align-items:center;gap:6px;letter-spacing:.02em}
.sink-legend .chip i{width:7px;height:7px;border-radius:2px;background:var(--sc,#C9AE79);
      box-shadow:0 0 0 1px rgba(255,253,247,.85)}
.sink-legend .chip b{font-weight:700;color:#8A6E3C;font-variant-numeric:tabular-nums}
/* 主要消耗：贴在栏底，与上方的构成条拉开层次 */
.sink-list{display:flex;flex-direction:column;gap:5px;font-size:11px;color:#5C5245}
.sink-list .sk{font-size:10px;letter-spacing:.12em;color:#A2957C;margin-bottom:1px}
.sink-list .si{display:flex;align-items:center;gap:7px}
.sink-list .si i{flex:0 0 6px;width:6px;height:6px;border-radius:2px;background:var(--sc,#C9AE79)}
.sink-list .si span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sink-list .si b{font-weight:700;color:#8A6E3C;font-variant-numeric:tabular-nums}
.sink.empty{font-size:11.5px;color:#A2957C;padding:26px 0 0}
.comp{display:flex;flex-direction:column;gap:5px}
.crow{display:flex;align-items:center;gap:8px;font-size:11.5px}
.crow .cn{width:72px;flex:0 0 72px;color:#5C5245;letter-spacing:.04em;
      overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
/* 菱点用 clip-path 裁形（不用 rotate）：旋转盒的左尖角会溢出 .cn 的 overflow:hidden 被切平 */
/* 菱点去饱和：段色混金，避免一行十种高饱和色在奶油底上跳 */
.crow .cn::before{content:"";display:inline-block;width:6px;height:6px;margin-right:6px;
      background:var(--cc,#C9AE79);
      background:color-mix(in srgb,var(--cc,#C9AE79) 58%,#A98A55);
      clip-path:polygon(50% 0,100% 50%,50% 100%,0 50%);vertical-align:1px}
.crow .ct{position:relative;flex:1;height:10px;border-radius:6px;
      background:linear-gradient(180deg,rgba(255,255,255,.78),rgba(244,236,219,.78));
      box-shadow:inset 0 1px 2px rgba(122,101,68,.14),0 0 0 1px rgba(201,174,121,.30)}
/* 条身统一暖金墨（左香槟右古铜）：段色只留在标签菱点上，避免十种高饱和色并排突兀 */
.crow .ct i{position:relative;display:block;height:100%;min-width:11px;border-radius:6px;
      background:linear-gradient(180deg,rgba(255,255,255,.46) 0%,rgba(255,255,255,0) 58%),
                 linear-gradient(90deg,#E9D2A2 0%,#CDA465 58%,#BB8F47 100%);
      box-shadow:inset 0 1px 0 rgba(255,255,255,.50),0 1px 3px rgba(122,101,68,.20)}
.crow .ct i::after{content:"";position:absolute;right:-4px;top:50%;width:7px;height:7px;margin-top:-3.5px;
      transform:rotate(45deg);background:#FFFDF7;
      box-shadow:0 0 0 1.5px #C2A166,0 1px 2px rgba(122,101,68,.26)}
.crow .cv{width:30px;flex:0 0 30px;text-align:right;color:#8A6E3C;font-weight:700;
      font-variant-numeric:tabular-nums}

/* ── 页脚装帧 ── */
.foot{margin-top:30px}
</style>

<style id="final-2026-12-06">
/* ① 仪表盘：变化之最 : 养成进度 = 1 : 1.55（分类构成已移除） */
.dash{grid-template-columns:1fr 1.55fr!important}
/* ② 分类构成：细实心金条，无轨道、无把柄、无渐变 */
.ct{background:none!important;box-shadow:none!important;height:8px!important;border-radius:0!important}
.ct i{height:8px!important;border-radius:3px!important;min-width:4px!important;
      background:#C9A263!important;box-shadow:none!important}
.ct i::after{display:none!important}
/* ③ 本段合计：只留两个胶囊 */
.csum-bar{display:none!important}
/* ③-0 没有图标时不留空槽（家具等图标库里没有的物品） */
.card .cico:empty{display:none}
/* ③-1 变化之最：把「现有 N」压到数字下方单独一行，避免窄卡里被拆成两行 */.star .sv{display:flex;flex-direction:column;align-items:flex-start;gap:1px}
.star .sv small{display:block;margin-left:0;white-space:nowrap;font-size:11px;
                line-height:1.35;color:#8A7E68;letter-spacing:.02em}
/* ③-2 变化之最：收获最多在上、消耗最多在下，上下排列（2026-12-18 用户要求），不再左右并排 */
.stars{flex-direction:column}
.tops{display:flex;flex-direction:column;gap:12px;align-items:stretch}
.top{flex:1;min-width:0;padding:11px 13px 12px;border-radius:12px;
     background:linear-gradient(180deg,#FFFFFF 0%,#FBF6EA 100%);
     border:1px solid #E9DDC4;box-shadow:0 2px 6px rgba(122,101,68,.08)}
.top-h{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px}
/* 小标题与增减数值都做成胶囊：收获绿色、消耗红色 */
.top-h .sk{display:inline-flex;align-items:center;font-size:12px;letter-spacing:.14em;color:#A2957C;
           padding:1px 10px 2px;border-radius:999px;line-height:1.5}
.top.up .top-h .sk{background:rgba(44,115,80,.10);color:#2C7350;box-shadow:inset 0 0 0 1px rgba(44,115,80,.24)}
.top.dn .top-h .sk{background:rgba(155,58,45,.09);color:#9B3A2D;box-shadow:inset 0 0 0 1px rgba(155,58,45,.24)}
.top-h em{font-style:normal;font-size:10px;font-weight:800;letter-spacing:.06em;color:#B49566;
          padding:1px 7px 2px;border-radius:999px;background:rgba(201,174,121,.16);line-height:1.3}
.top ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:7px}
.top li{display:flex;align-items:center;gap:9px;min-width:0;padding-top:7px;border-top:1px solid rgba(201,174,121,.18)}
.top li:first-child{border-top:0;padding-top:0}
.top .ti{flex:0 0 32px;width:32px;height:32px;border-radius:8px;overflow:hidden;
         box-shadow:0 0 0 1px #DFD0B0,0 0 0 2px #FFFDF7,0 2px 5px rgba(122,102,70,.18)}
.top .ti img{width:100%;height:100%;object-fit:cover;display:block}
.top .tn{flex:1;min-width:0;font-size:13px;font-weight:700;color:#333B48;line-height:1.3;
         overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.top .tv{flex:none;font-size:14.5px;font-weight:800;letter-spacing:.2px;white-space:nowrap;
         font-variant-numeric:tabular-nums;padding:1px 9px 2px;border-radius:999px;line-height:1.4}
.top.up .tv{color:#2C7350;background:rgba(44,115,80,.09);box-shadow:inset 0 0 0 1px rgba(44,115,80,.22)}
.top.dn .tv{color:#9B3A2D;background:rgba(155,58,45,.08);box-shadow:inset 0 0 0 1px rgba(155,58,45,.22)}
.top-none{font-size:12px;color:#A2957C;padding:6px 0 4px}
/* ④ 养成与活动块 */
/* ★ 2026-12-11：原 .pgrid4b 四格存量（已持有角色/满好感度/圣遗物满级/成就总数）
   按用户要求整行去掉，换成下面 .evts 的变化流水。.pgrid4b 系列样式保留，
   以防旧产物或别处还在引用，但不再有新代码生成它。 */
.pgrid4b{display:grid;grid-template-columns:repeat(4,1fr);gap:14px 20px;padding:14px 2px 4px}
.pgrid4b .pcell{display:flex;flex-direction:column;gap:2px;min-width:0}
.pgrid4b b{font-size:25px;line-height:1.05;color:#5C5245;font-weight:700;
           font-variant-numeric:tabular-nums;white-space:nowrap}
.pgrid4b b .dl{font-style:normal;font-size:11px;font-weight:700;color:#4E8A5F;
               margin-left:3px;vertical-align:2px}
.pgrid4b span{font-size:10.5px;color:#8A7E68;white-space:nowrap}
.gempty{padding:4px 2px 9px;font-size:11px;color:#A2957C;letter-spacing:.04em}
.gtoday{margin:2px 0;padding:7px 8px;border-radius:8px;
        background:linear-gradient(180deg,rgba(255,252,244,.95),rgba(248,240,222,.75));
        border:1px solid rgba(201,174,121,.45)}
.gt-h{font-size:10px;letter-spacing:.14em;color:#A2957C;margin-bottom:5px}
.gt-r{display:flex;gap:7px;font-size:11px;line-height:1.55;color:#5C5245}
.gt-k{flex:0 0 36px;color:#8A7A5E;font-size:10.5px;white-space:nowrap}
.gt-v{flex:1;min-width:0}
/* ④-1 变化记录流水（替代四格存量）：一行一类，只有变化的那类才点亮 */
/* 双层边线：外层一条暖金线，框内一圈更细的金线 */
.evts{margin-top:9px;padding:8px 10px 4px;border-radius:8px;
      border:1px solid rgba(178,158,120,.52);background:#FDFAF3;
      box-shadow:inset 0 0 0 1px rgba(201,174,121,.30),inset 0 1px 0 rgba(255,255,255,.85)}
.ev-r{display:flex;gap:8px;align-items:baseline;padding:3.5px 0;
      font-size:11.5px;line-height:1.5;color:#4F4636;
      border-bottom:1px solid rgba(201,174,121,.16)}
.ev-r:last-child{border-bottom:0}
/* 类别图标：18×22 的槽，徽章类的图标竖长，按高度收才和方图一样大；
   没有图标的类别留一个看不见的槽，各行的类别名左缘才对齐 */
.ev-i{flex:0 0 18px;width:18px;height:22px;align-self:flex-start;
      margin-top:-1px;object-fit:contain;display:block}
.ev-i.none{visibility:hidden}
/* 声望行的地区徽记：紧跟类别名之后，在每个变化的地区名前面 */
.ev-sig{display:inline-block;width:15px;height:15px;object-fit:contain;vertical-align:-2.5px;margin:0 5px 0 0;opacity:.8}
/* 养成与活动标题：用冒险之证图标代替原来的菱形符号 */
.dh b.ev-h::before{display:none}
.dh .dh-ico{width:26px;height:26px;flex:0 0 26px;object-fit:contain;display:block}
/* 圣遗物 / 成就 / 任务三行的「查看详情」：常态一行字，点开后在行下方展开明细 */
.ev-more{margin-left:7px;display:inline-flex;align-items:center;gap:3px;padding:1px 9px 2px;border-radius:999px;border:1px solid rgba(178,158,120,.62);
  background:#FFFDF8;color:#8A6E3C;font-family:inherit;font-size:10.5px;font-weight:700;letter-spacing:.04em;line-height:1.5;cursor:pointer;vertical-align:1px}
.ev-more:hover{background:#F6ECD8;border-color:#C9AE79;color:#6E5428}
.ev-more::after{content:"▾";font-size:9px;line-height:1;display:inline-block}
.ev-more[aria-expanded="true"]::after{transform:rotate(180deg)}
.ev-d[hidden]{display:none}
.ev-d{margin:1px 0 7px 84px;padding:9px 11px 10px;border-radius:10px;background:#FBF7EC;border:1px solid rgba(201,174,121,.38);
  box-shadow:inset 0 1px 0 #fff,0 2px 6px rgba(122,101,68,.06);font-size:11px;line-height:1.55;color:#4F4636}
.ev-d-h{font-size:10.5px;font-weight:700;letter-spacing:.08em;color:#8A6E3C;margin-bottom:6px}
.ad-list{display:flex;flex-direction:column;gap:5px}
.ad{display:flex;align-items:center;gap:9px;padding:5px 8px 5px 6px;border-radius:10px;background:#FFFDF8;border:1px solid rgba(201,174,121,.26)}
.ad-ico{width:40px;height:40px;flex:0 0 40px;border-radius:10px;overflow:hidden;background:#EFE6D2;box-shadow:0 0 0 1px #DFD0B0,0 2px 5px rgba(122,102,70,.18)}
.ad-ico img{width:100%;height:100%;object-fit:cover;display:block}
.ad-ico:empty{display:none}
.ad-meta{flex:1;min-width:0}
.ad-name{display:flex;align-items:baseline;font-size:12px;font-weight:700;color:#3D3324;line-height:1.35}
.ad-name em{font-style:normal;font-weight:600;font-size:10.5px;color:#8B7B64;margin-left:6px}
/* 圣遗物详情卡片右上角的强化词条数：整件圣遗物一共命中的词条数（含初始词条） */
.ad-rolls{margin-left:auto;padding-left:8px;font-size:10.5px;font-weight:600;color:#8A6E3C;letter-spacing:.02em;white-space:nowrap}
.ad-main{font-size:11px;font-weight:700;color:#5C5245;margin-top:1px}
.ad-sub{display:flex;flex-wrap:wrap;align-items:center;gap:3px 5px;font-size:10.5px;line-height:1.5;color:#7A6E5C;margin-top:2px}
/* 被强化命中的副词条：整条包成胶囊，右侧圆点里是命中次数；没命中的保持纯文字 */
.ad-hit{display:inline-flex;align-items:center;gap:4px;padding:0 4px 0 7px;border-radius:999px;
        background:#F4EDDD;box-shadow:inset 0 0 0 1px rgba(201,174,121,.42);color:#5C4A2E;font-weight:600;white-space:nowrap}
.ad-hit b{display:inline-block;min-width:14px;height:14px;padding:0 4px;border-radius:999px;background:#C7A45E;color:#2E2415;
          font-size:9px;font-weight:700;line-height:14px;text-align:center}
.ad-subt{white-space:nowrap}
.ac-grid{display:grid;grid-template-columns:1fr 1fr;gap:5px 14px}
.ac{padding:1px 0;min-width:0}
.ac b{display:block;font-size:11.5px;color:#3D3324;line-height:1.45}
.ac b::before{content:"✦ ";color:#C9A45E;font-weight:400}
.ac span{display:block;font-size:10.5px;color:#8B7B64;line-height:1.45;margin-top:1px}
.qd-list{display:flex;flex-direction:column}
.qd{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 7px;padding:3px 0;border-bottom:1px dashed rgba(201,174,121,.28)}
.qd:last-child{border-bottom:0}
.qd-k{flex:none;font-size:10px;font-weight:700;letter-spacing:.04em;color:#8A6E3C;background:rgba(201,174,121,.2);border-radius:6px;padding:0 6px 1px;line-height:1.6}
.qd b{font-size:11.5px;font-weight:700;color:#3D3324}
.qd-d{flex-basis:100%;font-size:10.5px;color:#8B7B64;line-height:1.5;padding-left:2px}
/* ⑥ 角色与武器的查看详情：角色头像 + 技能 / 天赋 / 命座小图标；武器沿用圣遗物 .ad 卡片 */
.ch-list{display:flex;flex-direction:column;gap:5px}
.ch{display:flex;gap:8px;padding:6px 8px 7px 6px;border-radius:10px;background:#FFFDF8;border:1px solid rgba(201,174,121,.26)}
.ch-ava{width:42px;height:42px;flex:0 0 42px;border-radius:50%;overflow:hidden;background:#EFE6D2;box-shadow:0 0 0 1px #DFD0B0,0 2px 5px rgba(122,102,70,.18)}
.ch-ava img{width:100%;height:100%;object-fit:cover;display:block}
.ch-ava:empty{display:none}
.ch-meta{flex:1;min-width:0}
.ch-name{font-size:12px;font-weight:700;color:#3D3324;line-height:1.35}
/* 星级：五星金色、四星紫色（武器与角色详情共用） */
.rar{margin-left:5px;font-size:10px;font-weight:700;letter-spacing:.5px;color:#7A5318;white-space:nowrap}
.rar.r4{color:#6A4292}
.ch-sub{font-size:10.5px;color:#7A6E5C;line-height:1.45;margin-top:1px}
.ch-icons{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin-top:4px}
.ch-grp{display:inline-flex;align-items:center;gap:3px}
.ch-tag{font-size:9.5px;font-weight:600;color:#A2957C;letter-spacing:.06em;margin-right:1px;white-space:nowrap}
/* 技能与天赋图标是白色字形贴在透明底上，垫一块深色圆角底才看得清（游戏里也是深底） */
.ch-i{width:26px;height:26px;flex:0 0 26px;border-radius:7px;overflow:hidden;background:linear-gradient(180deg,#4C4742,#37322D);box-shadow:0 0 0 1px rgba(201,174,121,.55),0 1px 3px rgba(122,102,70,.2)}
.ch-i img{width:100%;height:100%;object-fit:cover;display:block}
.ch-i:empty{display:none}
.ch-i.off img{opacity:.3;filter:grayscale(.7)}
.ev-k{flex:0 0 62px;font-size:13px;font-weight:600;letter-spacing:.06em;color:#8A7A5E;white-space:nowrap}
.ev-v{flex:1;min-width:0;word-break:break-word}
/* 内容多的行：一条变化一枚浅底标签，整枚换行排开，不再用「；」挤成一段 */
.ev-v.ev-tags{display:flex;flex-wrap:wrap;align-items:center;gap:4px 5px}
.ev-t{display:inline-block;max-width:100%;padding:1px 8px 2px;border-radius:7px;background:#F4EDDD;
      box-shadow:inset 0 0 0 1px rgba(201,174,121,.30);line-height:1.5}
.ev-v.ev-tags .ev-more{margin-left:2px}
/* 同一国家的供奉变化：徽记放在大胶囊外面（左侧放大），胶囊里是各自的供奉标签 */
.ev-og{display:inline-flex;align-items:center;gap:5px;max-width:100%}
.ev-og .ev-sig{width:32px;height:32px;flex:none;opacity:1;margin:0}
.ev-ogc{display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px;min-width:0;padding:2px 5px;border-radius:12px;
        background:#F2E8D3;box-shadow:inset 0 0 0 1px rgba(201,174,121,.50)}
.ev-ogc .ev-t{display:inline-flex;align-items:center;gap:4px;height:20px;padding:0 8px;line-height:1.2;
              background:#FDFAF3;box-shadow:inset 0 0 0 1px rgba(201,174,121,.36)}
/* 大胶囊里的供奉徽记缩小一号，区域胶囊与供奉胶囊高度一致 */
.ev-ogc .ev-sig{width:12px;height:12px;flex:none;opacity:.85;margin:0;vertical-align:0}
/* 含国家大胶囊的行改按顶部对齐：大徽记的底边会把基线拽下去，类别名就飘走了 */
.ev-r:has(.ev-og){align-items:flex-start}
.ev-r:has(.ev-og) .ev-k{padding-top:3px}
/* 超过 6 项的行先露前 6 枚标签，其余收在「展开其余」按钮后 */
.ev-tags.ev-cut .ev-x{display:none}
.ev-fold{display:inline-flex;align-items:center;gap:3px;padding:1px 8px 2px;border-radius:7px;
         border:1px dashed rgba(178,158,120,.78);background:transparent;color:#8A6E3C;
         font-family:inherit;font-size:10.5px;font-weight:700;letter-spacing:.04em;line-height:1.5;cursor:pointer}
.ev-fold:hover{background:#F6ECD8;border-color:#C9AE79;color:#6E5428}
.ev-fold::after{content:"▾";font-size:9px;line-height:1;display:inline-block}
.ev-fold[aria-expanded="true"]::after{transform:rotate(180deg)}
/* 无变化的那类：整行压暗，值写成「无」，让人一眼扫过就知道今天没动 */
.ev-r.off .ev-k,.ev-r.off .ev-v{color:#B9AE99;font-weight:400}
.ev-r.off .ev-v{font-style:normal}
/* ⑤ 窄屏：页头数据牌回到文档流，仪表盘单列，卡片降列 */
@media(max-width:980px){
  .masthead{flex-direction:column;align-items:flex-start;gap:6px;margin-bottom:14px;padding:0}
  .masthead .topmeta{text-align:left;padding-bottom:0}
  .masthead .topmeta .fhint{margin:0}
  .hero{height:auto!important;min-height:clamp(260px,42vw,480px);padding-bottom:22px!important;
        margin-bottom:26px!important}
  .hero::after{height:78px!important}
  .hero .stats{position:static!important;left:auto;right:auto;bottom:auto;
    margin:16px auto 0!important;padding:0 14px!important;width:100%;max-width:660px;
    display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px!important}
  .hero .stat{justify-content:center;min-width:0;padding:8px 10px!important}
  .dash{grid-template-columns:1fr!important}
  .dcol+.dcol::before{display:none}
}
@media(max-width:760px){
  body{padding:18px 14px 48px!important}
  .hero .stats{grid-template-columns:1fr 1fr!important;max-width:420px}
}
@media(max-width:1180px){.cgrid{grid-template-columns:repeat(4,minmax(0,1fr))!important}}
@media(max-width:960px){.cgrid{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
@media(max-width:720px){.cgrid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:10px!important}}
@media(max-width:360px){.cgrid{grid-template-columns:1fr!important}}
@media(max-width:520px){
  .csec-h{height:64px}
  .csec-h .cava{height:50px;margin-left:8px}
  .csec-h .ctitle{font-size:14px;padding:5px 12px;margin-left:7px;white-space:nowrap}
  .csec-h .ccnt{font-size:10px;margin-right:8px;padding-left:6px;white-space:nowrap}
  .stars,.tops{flex-direction:column!important}
  .star{width:100%}
  .pgrid4b{grid-template-columns:repeat(2,1fr)}
}
/* ── 分支方格与交互走势（旅行日志 fork 增加）：固定窄轨方格，组内物品数再少也不拉宽 ── */
.cbranch{margin:0}
.csub{margin:15px 0 9px}
.cgrid.tiles{grid-template-columns:repeat(auto-fill,100px)!important;gap:12px 10px!important;align-items:start}
.card.tile{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 5px 8px;
           min-height:0;text-align:center}
.card.tile.chefcard{min-height:0;padding:6px 5px 8px}
.card.tile .cico{width:100%;height:auto;flex:none;aspect-ratio:1/1;border-radius:10px;
                 box-shadow:0 0 0 1px rgba(255,255,255,.45),0 3px 8px rgba(90,72,40,.2)}
.card.tile .cico:empty{display:block}
.ric.r5,.card.tile .cico.r5{background:linear-gradient(135deg,#945c2c,#b27330)}
.ric.r4,.card.tile .cico.r4{background:linear-gradient(135deg,#5e5789,#9c75b7)}
.ric.r3,.card.tile .cico.r3{background:linear-gradient(135deg,#567496,#5392b8)}
.ric.r2,.card.tile .cico.r2{background:linear-gradient(135deg,#4b6c67,#519072)}
.ric.r1,.card.tile .cico.r1{background:linear-gradient(135deg,#6a6d74,#868586)}
.card.tile .cmeta{width:100%;flex:none;display:flex;flex-direction:column;align-items:center;gap:2px}
.card.tile .cname,.card:has(.bdg) .cname{font-size:11.5px;font-weight:600;color:#5C5448;
     line-height:1.3;padding-right:0;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.card.tile .cnum{justify-content:center;gap:2px 4px;margin-top:0;font-size:13.5px;font-weight:800;
                 line-height:1.3;white-space:nowrap}
.card.tile .cnum.long{font-size:12px}
.card.tile .cnum i{font-size:10px;font-weight:700;padding:0 4px;top:0;line-height:1.55;border-radius:100px}
.card.tile .cico .bdg,.card.tile .cnum .bdg{position:absolute;left:5px;right:auto;top:5px;z-index:2;margin:0}
.card.tile .cico img.badge-chef{position:absolute;right:2px;bottom:2px;top:auto;left:auto;height:40px;width:auto;z-index:1}
.card.tile .cico img.badge-chef.fb{width:34px;height:34px}
.card.tile .cchef{position:static;width:auto;max-width:100%;font-size:10px;font-weight:600;color:#8A6E3C;
                  background:rgba(201,174,121,.18);border:0;border-radius:4px;padding:0 4px;line-height:1.45;
                  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cpin{position:absolute;right:5px;top:5px;z-index:3;width:22px;height:22px;border-radius:7px;
      border:1px solid rgba(180,149,102,.45);background:rgba(255,252,244,.94);color:#8A6E3C;
      display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer;
      opacity:0;transition:opacity .15s ease,color .15s ease,background .15s ease;
      box-shadow:0 1px 4px rgba(60,45,20,.2)}
.card:hover .cpin,.card:focus-within .cpin,.card.pin .cpin,.cpin.on{opacity:1}
.card.pin .cpin,.cpin.on{background:#C9AE79;border-color:#C9AE79;color:#FFFDF8}
@media(hover:none){.cpin{opacity:1}}

/* 关注栏展开时给页面底部留位 */
body.rpt-has-dock{padding-bottom:230px}
#rpt-tip[hidden],#rpt-mask[hidden],#rpt-pins[hidden]{display:none!important}

/* 稀有度小图标底托（弹窗头、悬浮提示、关注小卡共用） */
.ric{display:inline-flex;width:40px;height:40px;border-radius:10px;overflow:hidden;flex:none;
     box-shadow:0 0 0 1px rgba(255,255,255,.4)}
.ric img{width:100%;height:100%;object-fit:cover;display:block}

/* 悬停 30 天走势小卡 */
.rpt-tip{position:fixed;z-index:70;width:252px;padding:10px 12px 8px;border-radius:12px;pointer-events:none;
         background:linear-gradient(180deg,#FFFDF8 0%,#FAF3E4 100%);border:1px solid #DECAA2;
         box-shadow:0 10px 26px rgba(80,60,28,.2),inset 0 0 0 1px rgba(255,255,255,.85);
         color:#4E4336;font-family:var(--f);font-synthesis-weight:none}
.rt-h{display:flex;align-items:center;gap:9px}
.rt-name{font-size:13.5px;font-weight:700;color:#4E4336;line-height:1.3;min-width:0;flex:1;
         overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rt-num{display:flex;align-items:baseline;gap:7px;margin-top:6px;font-variant-numeric:tabular-nums}
.rt-num b{font-size:15px;color:#333B48}
.rt-num i,.rpd-num i{font-style:normal;font-size:11px;font-weight:700;padding:0 5px;border-radius:100px;line-height:1.5}
.rt-num i.up,.rpd-num i.up{color:#2C7350;background:rgba(46,139,87,.1)}
.rt-num i.down,.rpd-num i.down{color:#9B3A2D;background:rgba(192,57,43,.09)}
.rt-sp{margin-top:4px;padding:12px 4px 12px}
.rspark{position:relative;display:block;height:36px;width:100%}
.rspark svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:block}
.rsp-line{fill:none;stroke:#B08B4F;stroke-width:1.6;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.rsp-note{display:flex;height:60px;align-items:center;justify-content:center;font-size:11.5px;color:#A2957C}
.rsp-dot{position:absolute;width:9px;height:9px;margin:-4.5px 0 0 -4.5px;border-radius:50%;
         background:#FFFDF8;border:1.5px solid #B08B4F;display:flex;align-items:center;justify-content:center}
.rsp-dot i{width:3px;height:3px;border-radius:50%;background:#6E5428}
.rsp-lab{position:absolute;font-size:10px;line-height:1.2;color:#8A7E68;white-space:nowrap;
         font-variant-numeric:tabular-nums}
.rsp-lab.l{left:0}
.rsp-lab.r{right:0}
.rsp-lab.c{left:50%;transform:translateX(-50%)}
.rsp-lab.up{margin-top:-15px}
.rsp-lab.dn{margin-top:5px}

/* 数量走势弹窗 */
.rpt-mask{position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;
          padding:20px;background:rgba(38,30,18,.42);font-family:var(--f);font-synthesis-weight:none}
.rpt-dialog{width:680px;max-width:100%;max-height:92vh;overflow:auto;border-radius:16px;
            background:linear-gradient(180deg,#FFFDF8 0%,#FAF3E4 100%);border:1px solid #DCC69A;
            box-shadow:0 22px 60px rgba(40,28,10,.32),inset 0 0 0 1px rgba(255,255,255,.9);
            padding:20px 24px 18px;color:#4E4336}
#rpt-modal-body{font-family:var(--f);font-synthesis-weight:none}
.rmd-h{display:flex;align-items:center;gap:11px}
.rmd-h h3{margin:0;font-size:19px;font-weight:800;color:#4E4336;letter-spacing:.03em;min-width:0;flex:1}
.rmd-x{width:30px;height:30px;border-radius:9px;border:1px solid rgba(169,141,87,.34);
       background:rgba(255,252,246,.85);color:#8A7E68;font-size:20px;line-height:1;cursor:pointer;
       display:flex;align-items:center;justify-content:center;padding:0}
.rmd-x:hover{border-color:#C9AE79;color:#6E5428}
.rmd-bar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin:14px 0 14px}
.rseg{display:inline-flex;padding:3px;border-radius:10px;background:#F0E7D3;border:1px solid rgba(169,141,87,.28);gap:3px}
.rseg-b{border:0;background:transparent;color:#8A7E68;font-family:inherit;font-size:12.5px;font-weight:700;
        padding:5px 18px;border-radius:8px;cursor:pointer;line-height:1.4}
.rseg-b.on{background:#FFFDF8;color:#6E5428;box-shadow:0 1px 4px rgba(122,101,68,.16)}
.rsel-lab{display:inline-flex;align-items:center;gap:8px;font-size:12.5px;color:#8A7E68}
.rsel{font-family:inherit;font-size:12.5px;font-weight:600;color:#4E4336;background:#FFFDF8;
      border:1px solid rgba(169,141,87,.4);border-radius:8px;padding:5px 10px;cursor:pointer;outline:none}
.rct-h{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.rct-h h4{margin:0;display:flex;align-items:center;gap:8px;font-size:15px;font-weight:800;color:#4E4336}
.rct-h h4 i{width:10px;height:10px;border-radius:3px;background:#C9AE79}
.rct-sum{display:inline-flex;align-items:baseline;gap:9px;font-variant-numeric:tabular-nums}
.rct-lab{font-size:12px;color:#8A7E68}
.rct-val{font-size:16px;font-weight:800;color:#333B48}
.rct-dlt{font-size:12px;font-weight:700}
.rct-dlt em{font-style:normal;font-weight:500;color:#8A7E68}
.rct-dlt.up{color:#2C7350}
.rct-dlt.dn{color:#9B3A2D}
.rct-dlt.zero{color:#8A7E68}
.rct-row{display:flex;gap:8px}
.rct-y{width:52px;flex:none;height:150px;display:flex;flex-direction:column;align-items:flex-end;
       justify-content:space-between;font-size:11px;color:#8A7E68;line-height:1;font-variant-numeric:tabular-nums}
.rct-y.rct-yb{height:60px}
.rct-plot{position:relative;flex:1;min-width:0;height:150px;cursor:crosshair}
.rct-plot svg{display:block;width:100%;height:150px;overflow:visible}
.rct-grid{fill:none;stroke:rgba(169,141,87,.22);stroke-width:1;vector-effect:non-scaling-stroke}
.rct-area{fill:#C9AE79;fill-opacity:.16}
.rct-line{fill:none;stroke:#B08B4F;stroke-width:2;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.rct-cross{position:absolute;top:0;bottom:0;width:1px;background:#9C8B6C;pointer-events:none;
           transition:left .1s ease,opacity .1s ease}
.rct-dot{position:absolute;width:11px;height:11px;border-radius:50%;background:#C9AE79;
         border:2px solid #FFFDF8;box-shadow:0 1px 4px rgba(90,70,30,.3);
         transform:translate(-50%,-50%);pointer-events:none;transition:left .1s ease,top .1s ease}
.rct-cl{display:flex;align-items:baseline;justify-content:space-between;padding-left:60px;
        margin:12px 0 6px;font-size:12px;color:#8A7E68}
.rct-max{font-variant-numeric:tabular-nums;color:#7A6E5C}
.rct-bcol{flex:1;min-width:0}
.rct-bars{position:relative;display:flex;align-items:flex-start;height:60px;cursor:crosshair}
.rct-zero{position:absolute;left:0;right:0;height:1px;background:rgba(169,141,87,.35);pointer-events:none}
.rct-bar{position:relative;min-width:0;flex:1;align-self:flex-start;pointer-events:none;transition:opacity .12s ease}
.rct-bar.gain{background:#C9AE79;border-radius:3px 3px 0 0}
.rct-bar.loss{background:#C9AE79;border-radius:0 0 3px 3px}
.rct-xl{display:flex;justify-content:space-between;margin-top:6px;font-size:11px;color:#8A7E68;
        font-variant-numeric:tabular-nums}
.rpt-empty{margin:14px 0;padding:26px 0;text-align:center;font-size:13px;color:#A2957C;
           background:rgba(240,231,211,.4);border-radius:10px}
.rmd-basis{margin:12px 0 0;font-size:12px;color:#8A7E68}
.rmd-foot{display:flex;justify-content:flex-end;align-items:center;gap:10px;margin-top:14px}
.rbtn{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:7px 18px;
      border-radius:9px;border:1px solid rgba(169,141,87,.4);background:#FFFDF8;color:#5C5245;
      font-family:inherit;font-size:13px;font-weight:700;cursor:pointer;line-height:1.3}
.rbtn:hover{border-color:#C9AE79;background:#FBF4E3}
.rbtn.rpin-b.on{background:#EFE2C2;border-color:#C9AE79;color:#6E5428}

/* 底部关注栏 */
.rpt-dock{position:fixed;left:50%;transform:translateX(-50%);bottom:10px;z-index:60;
          width:min(1120px,calc(100vw - 28px));border-radius:14px;padding:7px 12px 10px;
          background:rgba(255,251,242,.96);border:1px solid #D9C294;
          box-shadow:0 10px 28px rgba(80,60,28,.2),inset 0 0 0 1px rgba(255,255,255,.85);
          backdrop-filter:blur(8px);font-family:var(--f);font-synthesis-weight:none;color:#4E4336}
.rpd-h{display:flex;align-items:center;justify-content:space-between;gap:10px}
.rpd-title{font-size:13px;font-weight:800;color:#5C5245;letter-spacing:.06em}
.rpd-title em{font-style:normal;font-size:11.5px;font-weight:600;color:#A2957C;margin-left:8px}
.rpd-fold{width:26px;height:24px;border-radius:7px;border:1px solid rgba(169,141,87,.34);
          background:#FFFDF8;color:#8A6E3C;font-size:11px;cursor:pointer;line-height:1;padding:0}
.rpd-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px;margin-top:6px;
          max-height:184px;overflow-y:auto;padding-right:2px}
.rpd-card{position:relative;padding:8px 10px 7px;border-radius:11px;cursor:pointer;
          background:#FFFDF8;border:1px solid #E8DCC2;transition:border-color .15s ease,box-shadow .15s ease}
.rpd-card:hover{border-color:#C9AE79;box-shadow:0 4px 12px rgba(122,101,68,.12)}
.rpd-x{position:absolute;right:6px;top:6px;width:24px;height:24px;border-radius:7px;
       border:1px solid rgba(180,149,102,.4);background:rgba(255,252,244,.95);color:#8A6E3C;
       display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer}
.rpd-x:hover{background:#F6E7C8;border-color:#C9AE79;color:#6E5428}
.rpd-top{display:flex;align-items:center;gap:9px;padding-right:24px}
.rpd-meta{min-width:0;flex:1}
.rpd-name{font-size:12.5px;font-weight:700;color:#4A5364;line-height:1.3;
          overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rpd-num{display:flex;align-items:baseline;gap:5px;margin-top:2px;font-size:13.5px;font-weight:800;
         color:#333B48;font-variant-numeric:tabular-nums}
.rpd-sp{padding:12px 2px 12px}
@media(max-width:640px){
  .rpt-dialog{padding:16px 14px}
  .rct-y{width:42px}
  .rct-cl{padding-left:50px}
}
/* ── 页头动态：周年拾光册动态章节场景（循环视频 + 静态海报底图） ──
   视频直接铺在原页头背景图之上（内联样式把背景图设为该场景的海报帧，视频未播时即海报）；
   标题、装饰与数据牌直接叠在画面上。 */
.hero::before{z-index:1}
.hscene{position:absolute;inset:0;width:100%;height:100%;border-radius:18px;
      object-fit:cover;z-index:0;pointer-events:none;user-select:none;background:transparent}
@media (prefers-reduced-motion:reduce){.hero .hscene{display:none!important}}
/* 养成与活动标题右侧：空月祝福与纪行 */
.dh{flex-wrap:wrap;row-gap:8px}
.dh .ev-meta{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:#8A6E3C;
  letter-spacing:.02em;white-space:nowrap;line-height:1.2}
.dh .ev-meta span{font-size:inherit;color:inherit;letter-spacing:inherit}
.dh .ev-meta.chg{color:#7A6234;font-weight:700}
.dh .ev-meta.off{color:#A2957C;font-weight:400}
.dh .ev-ar-ico,.dh .ev-bp-ico,.dh .ev-wk-ico{width:26px;height:26px;flex:0 0 26px;object-fit:contain;display:block}
.dh .ev-bp-arrow{color:#B9A57C;font-size:14px;margin:0 2px}
</style>
`
