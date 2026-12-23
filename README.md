<div align="center">

**简体中文** · [English](README.en.md)

<a href="https://github.com/one-step-a-day/travel-log/releases/latest">
<img src="assets/screenshots/travel-log/zh/hero.webp" alt="旅行日志（Travel Log）：选两份原神账号快照，一键生成你的旅行日志报告。">
</a>

<a href="https://github.com/one-step-a-day/travel-log/releases/latest">
<img src="assets/screenshots/travel-log/zh/download.webp" width="220" alt="下载最新版">
</a>

Windows 10/11（64 位）· 免费 · 简体中文 / English 界面 · 非官方工具

基于 [望月（Moongazer）](https://github.com/Capybara-sea/moongazer) 的独立分支 · 非官方工具，与米哈游无关；游戏美术、图标与游戏数据的版权归米哈游所有，仅供个人学习交流

</div>

## 使用方法

<img src="assets/screenshots/travel-log/zh/steps.webp" alt="三步：选好起点与终点快照；点击「生成你的旅行日志!」，网页 · 表格 · 分类段图三件套自动到桌面；每一段旅程的变化一页看全。">

## 功能

<img src="assets/screenshots/travel-log/zh/feature-log.webp" alt="从一份快照，到一本旅行日志：登录游戏时自动读取数据，保存每一份快照；起点 / 终点带星期与「当日首次」；默认只看有变化，还能搜索物品；七大类标签，一点就筛选；默认只勾「旅行日志」；点「生成你的旅行日志!」，产物自动到桌面">

<img src="assets/screenshots/travel-log/zh/feature-outputs.webp" alt="一次生成，三种用法：点「生成你的旅行日志!」，网页版旅行日志 .html、xlsx 表格 4 个工作表、分类段图七大类 3 倍长图 + 整页预览，三件套收进桌面">

<img src="assets/screenshots/travel-log/zh/feature-transfer.webp" alt="快照，也能带走：新增「导出快照」「导入快照」，勾选要带走的时间点；桌面、下载、文档三个文件夹都会自动找；换台电脑导入，同样能生成旅行日志">

<img src="assets/screenshots/travel-log/zh/feature-report.webp" alt="每一段旅程，一页看全：变化之最收获最多与消耗最多 TOP5、点开「查看详情」、折叠与展开">

<img src="assets/screenshots/travel-log/zh/feature-artifacts.webp" alt="圣遗物与武器：新满级圣遗物的词条数与命中次数、强化命中用胶囊标出、新获得数量与等级">

<img src="assets/screenshots/travel-log/zh/feature-explore.webp" alt="探索 · 供奉 · 声望：区域探索度、供奉体系与城市声望，按所属国家归组显示">

<img src="assets/screenshots/travel-log/zh/features-upstream.webp" alt="上游已有功能：自动同步（登录游戏时自动读取数据，保存每一份快照）、总览、角色与背包、收集、祈愿与规划、界面与隐私">

<details>
<summary>功能详细说明</summary>

### 旅行日志（本 fork 的新增与改动）

- **一键生成旅行日志**：在「旅行日志」页选好起点/终点快照（默认两天的当日首次），一次产出到桌面并在浏览器打开（文件名末尾带生成账号的 UID，快照没有 UID 时省略）：
  - `旅行日志_起_止_UID.html`（网页版旅行日志）；
  - `旅行日志表_起_止_UID.xlsx`（日期主表、完整变化、全部物品、说明 4 个工作表）；
  - `分类段_起_止_UID/`（每个大类一张 3 倍截图，另附整页预览）。
- **探索与供奉**：报告「养成与活动」的「探索」一行除各区域探索度外，还会列出期间升级的供奉体系（三界路飨祭、祀珑典仪、摹忆中枢、影域解析装置、聚所等），每个供奉名前带该供奉自己的徽记图标；区域与供奉按所属国家归组进同一枚大胶囊，胶囊外左侧挂着放大的该国国家徽记；总览「地区探索」里空之神殿的探索度并入蒙德，其供奉「摹忆中枢」与至冬的「影域解析装置」也各归入所在国家的格子（声望仍按各国原本的城市声望显示）。
- **变化之最与养成与活动**：总览「变化之最」按变化量列出收获最多 / 消耗最多 TOP5；「养成与活动」的每一行以标签排布（角色、好感、武器、圣遗物、探索、声望、成就、任务），超过 6 项先折叠、点「展开其余 N 项」再展开；声望与供奉的读数只记真实变化，读数回落的异常读取会被忽略。
- **圣遗物详情**：新满级圣遗物显示部位、主副属性与总「词条 N 次」，强化命中的副词条带胶囊并标出命中次数。
- **页头背景**：18 张 `周年拾光册` 插画重裁后打包进 exe，每生成一次轮换下一张，画面聚焦在人物所在的视觉焦点。
- **字体选择**：报告工具栏的字体下拉会读取本机已安装的字体（Windows 用 DirectWrite 枚举），也可选「最常使用」自动使用生成次数最多的字体；字体只按名字引用、从不打包，看报告的电脑装了才生效。
- **保留天数提示**：最大保存天数选有限天数时，下拉旁的备注图标悬停提示「超过最近 N 天的将被删除」，选「一直保存」时不显示。
- **快照导出与导入**：在旅行日志页点「导出快照」勾选要导出的时间点（默认当前起点与终点），写到桌面的 `旅行日志快照_UID_起_止.json`；点「导入快照」时先检查桌面、下载、文档里有没有导出文件，没有会提示「当前设备没有检测到可导入的快照数据」，有则列出每个时间点（本机已有的标为「已存在」；设置了最大保存天数时，超出期限的旧时间点标为「超出保留期限」并禁止勾选），勾选后导入并保留原来的读取时间。
- 页面固定按大体分类（作者 7 大类）分组，去掉「使用大体分类」勾选；起止下拉的日期带星期；去掉「活跃天数」与「原作者」字样。
- **自动更新**：更新来源为本仓库的 Releases（`latest.json`）；启动时自动检查更新（可在设置里关闭），新版本在后台下载后，点关于页的「重启更新」即可替换并重启；放在只读文件夹里的便携版改为打开发布页。

### 上游已有功能

- **自动同步**：从游戏网络流量读取数据并保存快照（需要管理员权限；开启后每次登录游戏自动记录）。
- **总览 / 角色 / 武器 / 圣遗物 / 背包**：按账号查看等级、天赋、圣遗物评分与背包统计。
- **收集**：料理、摆设、旋曜玉帛、成就、纪行等收集进度。
- **祈愿与规划**：查询祈愿记录，规划角色/武器升级所需的材料与摩拉。
- 中英文界面、深浅主题；账号数据仅保存在本机。

</details>

## 报告截图

![报告封面：起始/截止时间、区间与增减统计](assets/screenshots/travel-log/report-cover.jpg)

![报告概览：变化之最（收获 / 消耗 TOP5）与养成与活动（角色、好感、武器、圣遗物、探索、声望、成就、任务）](assets/screenshots/travel-log/report-overview.jpg)

![分类卡片：货币（物品图标与增减）](assets/screenshots/travel-log/report-currency.jpg)

点击「查看详情」可展开的明细：

![角色变化详情：头像、星级、技能与命座图标](assets/screenshots/travel-log/report-characters.jpg)

![武器变化详情：星级、数量与图标](assets/screenshots/travel-log/report-weapons.jpg)

![新满级圣遗物详情：部位、主副属性、词条数与命中次数](assets/screenshots/travel-log/report-artifacts.jpg)

## 使用前须知

- 本程序为非官方工具，使用风险由用户自行承担。
- 自动同步需要管理员权限，只读取原神的网络数据，不向游戏发送数据、不修改游戏文件。
- 账号数据（快照、祈愿等）只保存在本机数据目录，不会上传。
- 旋曜玉帛地图点位、角色攻略链接与默认配装方案会从望月公共服务（`api.moongazer.group`）在线获取，获取时不发送账号信息；软件更新仍只从本仓库的 Releases 检查。
- 界面与报告是纯本地文件；报告可发给别人看，但固定字体的显示效果取决于对方电脑是否装有该字体。

## 下载与安装

发布版可从本仓库的 Releases 下载便携版 `TravelLog_版本号_x64-portable.zip`：解压后运行其中的 `旅行日志.exe`（单文件免安装，双击即用）。第一次运行若出现 Windows SmartScreen 提示，请确认文件来自本仓库的 Releases 后再运行。

## 从源码构建（面向开发者）

需要：Windows 10/11 x64、Rust stable（1.100 以上）、Node.js 24、pnpm、7-Zip；`cargo xtask dist` 还需要 NSIS（由 Tauri 自动准备）。

```bash
pnpm install --frozen-lockfile   # 同时装好 Git 钩子
cargo xtask gen-data             # 生成前端要用的游戏数据和界面字体（不在 git 里）
cargo xtask pack                 # 生成编译时嵌入的自动同步数据包，更新游戏数据或同步依赖后需重新生成
cargo xtask check                # CI 跑的全部检查
pnpm --dir apps/desktop build
cargo build --release --features custom-protocol --manifest-path apps/desktop/src-tauri/Cargo.toml
```

- 发布构建必须带 `--features custom-protocol`，否则得到的是开发模式 exe。
- `apps/desktop/src/generated/`、`tools/datagen/.cache/`、`capture-pack/` 不入库：前者由 `cargo xtask gen-data` 从 GitHub 上锁定版本的公开游戏数据仓库生成（需要联网），`cargo xtask pack` 用于生成自动同步的抓包数据包。
- 抓包依赖 `teyvat.me-capture` 由 Cargo 按 tag `v1.18.13` 从 GitHub 拉取（见根 `Cargo.toml`）。
- 数据驱动的整页测试默认跳过（仓库不含真实账号快照）：设 `BAGSTAT_SNAPSHOTS` 指向一份快照夹具 JSON 即可运行；`BAGSTAT_RULES` 可选，默认读取生成数据表里的 `bagStatRules`。

## 致谢

- [望月 Moongazer](https://github.com/Capybara-sea/moongazer)：本 fork 的原项目（MIT）。
- [Teyvat.me Capture](https://github.com/tawan475/teyvat.me-capture)：抓包与解码。
- Snap Hutao、Enka.Network、Project Amber、AnimeGameData、Genshin Optimizer 等数据与图标来源（详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- [喵喵 miao-plugin](https://github.com/yoimiya-kokomi/miao-plugin)：圣遗物评分的算法与权重。
- [更纱黑体 Sarasa Gothic](https://github.com/be5invis/Sarasa-Gothic)：界面字体（SIL Open Font License 1.1）。

## 许可证

代码以 [MIT](LICENSE) 许可证发布（上游版权归 Capybara_sea 所有）。以下内容不在 MIT 范围内：

- 上游望月的 logo、应用图标与 README 宣传图不在 MIT 范围内，本 fork 已将其移除；现行应用图标为同人绘制的《原神》角色派蒙形象（`assets/logo/`、`apps/desktop/src-tauri/icons/`），派蒙及游戏美术的版权归米哈游所有，仅用于这个非商业的同人工具；`assets/screenshots/travel-log/` 为旅行日志报告截图与展示图。
- 游戏美术（报告里的页头插画、角色贴纸、类别图标、物品图标、国家徽记等）与游戏数据，版权归米哈游所有。
- 第三方组件与字体，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 声明

本项目为非官方工具，与米哈游没有任何关联；请勿用于商业用途或违反游戏用户协议的行为。
