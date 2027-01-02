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
- **探索与供奉**：报告「养成与活动」的「探索」一行除各区域探索度外，还会列出期间升级的供奉体系（三界路飨祭、祀珑典仪、摹忆中枢、影域解析装置、聚所等），每个供奉名前带该供奉自己的徽记图标；区域与供奉按所属国家归组进同一枚大胶囊，胶囊外左侧挂着放大的该国国家徽记；总览「地区探索」里空之神殿的探索度并入蒙德，其供奉「摹忆中枢」与至冬的「影域解析装置」也各归入所在国家的格子（声望仍按各国原本的城市声望显示）。快照偶尔缺少探索点时，会自动从最近的完整快照补全。
- **变化之最与养成与活动**：总览「变化之最」按变化量列出收获最多 / 消耗最多 TOP5；「养成与活动」的每一行以标签排布（角色、好感、武器、圣遗物、探索、声望、成就、任务），超过 6 项先折叠、点「展开其余 N 项」再展开；声望与供奉的读数只记真实变化，读数回落的异常读取会被忽略。
- **圣遗物详情**：新满级圣遗物显示部位、主副属性与总「词条 N 次」，强化命中的副词条带胶囊并标出命中次数。
- **页头背景**：18 张 `周年拾光册` 插画重裁后打包进 exe，每生成一次轮换下一张，画面聚焦在人物所在的视觉焦点。
- **字体选择**：报告工具栏的字体下拉会读取本机已安装的字体（Windows 用 DirectWrite 枚举），也可选「最常使用」自动使用生成次数最多的字体；字体只按名字引用、从不打包，看报告的电脑装了才生效。
- **保留天数提示**：最大保存天数选有限天数时，下拉旁的备注图标悬停提示「超过最近 N 天的将被删除」，选「一直保存」时不显示。
- **快照导出与导入**：在旅行日志页点「导出快照」勾选要导出的时间点（默认当前起点与终点），写到桌面的 `旅行日志快照_UID_起_止.json`；点「导入快照」时先检查桌面、下载、文档里有没有导出文件，没有会提示「当前设备没有检测到可导入的快照数据」，有则列出每个时间点（本机已有的标为「已存在」；设置了最大保存天数时，超出期限的旧时间点标为「超出保留期限」并禁止勾选），勾选后导入并保留原来的读取时间。
- 页面固定按大体分类（作者 7 大类）分组，去掉「使用大体分类」勾选；起止下拉的日期带星期；去掉「活跃天数」与「原作者」字样。
- **自动更新**：更新来源为本仓库的 Releases（`latest.json`）；启动时自动检查更新（可在设置里关闭），新版本在后台下载后，点关于页的「重启更新」即可替换并重启；放在只读文件夹里的便携版改为打开发布页。
- **BetterGI 内嵌**：侧栏「工具 › BetterGI」可直接在应用内运行 BetterGI，支持联动启动与每日定时任务；电脑上已有 BetterGI 时优先使用本机安装，没有时首次打开会自动下载并校验随版本发布的内置 BetterGI 0.69.0（GPL-3.0，无需单独安装），也可手动指定 `BetterGI.exe`。

### 上游已有功能

- **首页**：今天的原粹树脂用于哪些材料、待办（每日委托、探索派遣、洞天宝钱、深境螺旋等挑战和进行中的活动）、进行中的祈愿，以及每天的游戏时长。
- **总览**：深境螺旋等挑战的进度、摩拉与原石的变化趋势，以及每次登录后的变化；可将账号数据导出为 GOOD 格式的文件，供 Genshin Optimizer 等工具导入。
- **挑战**：查看深境螺旋、幻想真境剧诗和幽境危战的往期记录（本期每间星数、各期徽章与出演阵容等）。
- **角色、武器、圣遗物、背包**：自动同步，支持筛选；角色详情展示立绘、配装结论、伤害构成与养成进度，背包关注的物品可拖动排序。
- **收集**：成就、游逸旅闻、摆设套装、旋曜玉帛与料理。
- **祈愿**：按卡池查看祈愿记录、保底和往期卡池，导入导出 UIGF 文件，估算现有资源能抽到什么；卡池信息联网更新。
- **规划**：为角色和武器设定培养目标，计算所缺材料及需先合成的材料。
- **配装（实验性）**：单人配装、队伍推荐、伤害构成图、潜力列表与一键强化，支持整理与对比。
- **提醒**：在首页的“今日体力”和“待办”卡片上按账号设置原粹树脂达到多少、委托刷新前多久、深境螺旋结束前多久等何时提醒；旅行日志在后台运行时也会发送 Windows 通知。
- **多账号**：登录游戏时自动切换。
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

- 需要 64 位 Windows 10 或 11，且原神电脑版须在同一台电脑上运行。手机、云原神和主机平台无法同步。自动同步目前仅在国服电脑版上测试过。
- 本程序为非官方工具，使用风险由用户自行承担；与米哈游无关。
- 无需登录米游社或其他账号。账号数据（快照、祈愿、记录等）只保存在本机数据目录，不会上传。开启自动同步时，游戏中所见和获得的宝箱、神瞳等收集物以及角色到访过的地点也会记录在本机数据库中，同样不会上传。
- 自动同步需要管理员权限，只读取原神的网络数据，不向游戏发送数据、不修改游戏文件。
- 旋曜玉帛地图点位、角色攻略链接、默认配装方案与卡池信息会从望月公共服务（`api.moongazer.group`）在线获取，获取时不发送账号信息；软件更新仍只从本仓库的 Releases 检查。
- 旅行日志默认不发送设备统计和错误报告；可在“设置 › 数据”中开启“发送设备统计和错误报告”。开启后两者会发往望月公共服务（`api.moongazer.group`），关闭后两者均不再发送。设备标识是由主板的硬件编号（系统 UUID 和主板序列号）计算出的哈希值，随旅行日志对自己服务器的请求一同发送，用于统计在线设备数；主板未提供编号时改用 Windows 的 MachineGuid，Linux 上使用 `/etc/machine-id`；原始编号不发送。错误报告在启动后发送一次，之后每小时发送一次，没有错误时不发送，内容为旅行日志版本、系统版本号、是否为便携版、是否以管理员身份运行，以及旅行日志日志中的警告、错误和崩溃（含界面和同步助手的错误、操作失败的原因，以及游戏内操作中途停止时的游戏窗口大小和识别到的画面；界面错误另带调用栈中各处的代码位置）：级别、出错的代码位置、错误信息、当时自动同步的读取方式、次数和最近一次发生的时间。错误信息在发送前会去除文件路径、链接（仅保留网址的主机名）、7 位及以上的数字、较长且含数字的字母数字串和所有非英文字符；来自 Teyvat.me Capture 的错误和发生在第三方库中的崩溃只发送出错位置，不发送错误信息。
- 自动同步记录每次变化时，会一并保存引起该变化的游戏消息，便于排查问题，30 天后自动删除。
- 从旅行日志启动原神时，Windows 会请求确认，因为原神需要管理员权限。旅行日志以管理员身份运行时（见下条）不再询问：旅行日志核对路径和米哈游的数字签名后直接启动原神。旅行日志只核对游戏程序本身，不核对同一文件夹中的其他文件，若有程序改动了其中的 DLL 等文件，改动的内容会以管理员权限运行。核对签名时以当前账户信任的证书为准，因此这项核对只能避免误启动其他文件，不能阻止电脑上已有的恶意程序。
- 自动同步需要管理员权限（读取方式为 Npcap 时通常不需要）。旅行日志不单独为同步提权，而是以管理员身份运行整个旅行日志：开启同步时，如旅行日志未以管理员身份运行，将以管理员身份重新启动，Windows 会请求确认。可在“设置 › 管理员权限”中开启“每次启动都以管理员身份运行”：确认一次后，旅行日志将自身复制一份到 Program Files，并添加以最高权限启动旅行日志的计划任务，之后启动旅行日志、从旅行日志启动原神都不再询问，通过旅行日志更新后也不再询问。以管理员身份运行时，旅行日志的整个界面都具有管理员权限，此电脑上以当前账户运行的其他程序也可能借旅行日志获得管理员权限。关闭此项时将删除计划任务和副本。自动同步仅读取原神的网络数据，不向游戏发送任何数据，也不修改游戏文件。
- 在游戏中加锁、解锁圣遗物（圣遗物页的“选择”）、处理单件圣遗物（右键菜单里的加锁、星标和定位）、换上配装（配装页的“在游戏中换上”）和强化圣遗物（配装页“潜力”中的“一键强化”）会模拟鼠标点击和按键来操作游戏。**《原神》用户协议将使用第三方工具和模拟操作列为违规行为，处理方式从警告到封禁账号不等。旅行日志不修改游戏文件和内存，但这不代表没有风险。是否使用由你决定，风险由你自行承担。**这项操作需以管理员身份运行旅行日志（见上条）。点击仅在原神窗口位于前台时发送，移动鼠标、按鼠标右键或 Esc 即停止。
- 界面与报告是纯本地文件；报告可发给别人看，但固定字体的显示效果取决于对方电脑是否装有该字体。

## 下载与安装

发布版可从本仓库的 Releases 下载便携版 `TravelLog_版本号_x64-portable.zip`：解压后运行其中的 `旅行日志.exe`（单文件免安装，双击即用）。第一次运行若出现 Windows SmartScreen 提示，请确认文件来自本仓库的 Releases 后再运行。首次打开 BetterGI 页且电脑上没有 BetterGI 时，会自动下载并解压内置的 BetterGI 0.69.0 副本（约 480 MB，校验 SHA-256），无需手动安装；已有 BetterGI 的用户继续使用自己的安装。

## 从源码构建（面向开发者）

需要：Windows 10/11 x64、Rust stable（1.100 以上）、Node.js 24、pnpm、7-Zip；`cargo xtask dist` 还需要 NSIS（由 Tauri 自动准备）。

```bash
pnpm install --frozen-lockfile   # 同时装好 Git 钩子
cargo xtask gen-data             # 下载前端要用的游戏数据和界面字体（不在 git 里）
cargo xtask pack                 # 生成编译时嵌入的自动同步数据包，更新游戏数据或同步依赖后需重新生成
cargo xtask check                # CI 跑的全部检查
pnpm --dir apps/desktop build
cargo build --release --features custom-protocol --manifest-path apps/desktop/src-tauri/Cargo.toml
```

- 发布构建必须带 `--features custom-protocol`，否则得到的是开发模式 exe。
- `apps/desktop/src/generated/`、`tools/datagen/.cache/`、`capture-pack/` 不入库：`cargo xtask gen-data` 从 GitHub 上锁定版本的 Moongazer-Metadata 仓库下载游戏数据（需要联网），随后运行 `tools/datagen/sync-bagstat-rules.mjs` 补上本 fork 的背包统计规则、物品 ID、特色料理与供奉数据；`cargo xtask pack` 会联网下载 AnimeGameData 表并生成自动同步的抓包数据包（含 `collectibles.json` 等）。网络较慢时可用 `CAPTURE_NAME_LANGUAGES=CHS` 只为数据包抓取简体中文物品名。
- 抓包依赖 `teyvat.me-capture` 由 Cargo 按 tag `v1.18.13` 从 GitHub 拉取（见根 `Cargo.toml`）。
- 数据驱动的整页测试默认跳过（仓库不含真实账号快照）：设 `BAGSTAT_SNAPSHOTS` 指向一份快照夹具 JSON 即可运行；`BAGSTAT_RULES` 可选，默认读取生成数据表里的 `bagStatRules`。

## 致谢

- [望月 Moongazer](https://github.com/Capybara-sea/moongazer)：本 fork 的原项目（MIT）。
- [Teyvat.me Capture](https://github.com/tawan475/teyvat.me-capture)：抓包与解码。
- Snap Hutao、Enka.Network、Project Amber、AnimeGameData、Genshin Optimizer 等数据与图标来源（详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- [喵喵 miao-plugin](https://github.com/yoimiya-kokomi/miao-plugin)：圣遗物评分的算法与权重。
- [更纱黑体 Sarasa Gothic](https://github.com/be5invis/Sarasa-Gothic)：界面字体（SIL Open Font License 1.1）。
- [BetterGI](https://github.com/babalae/better-genshin-impact)：随版本发布的内置副本为未修改的官方 0.69.0 构建（GPL-3.0）。

## 许可证

代码以 [MIT](LICENSE) 许可证发布（上游版权归 Capybara_sea 所有）。以下内容不在 MIT 范围内：

- 上游望月的 logo、应用图标与 README 宣传图不在 MIT 范围内，本 fork 已将其移除；现行应用图标为同人绘制的《原神》角色派蒙形象（`assets/logo/`、`apps/desktop/src-tauri/icons/`），派蒙及游戏美术的版权归米哈游所有，仅用于这个非商业的同人工具；`assets/screenshots/travel-log/` 为旅行日志报告截图与展示图。
- 游戏美术（报告里的页头插画、角色贴纸、类别图标、物品图标、国家徽记等）与游戏数据，版权归米哈游所有。
- 第三方组件与字体，见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)；随版本附带的内置 BetterGI 0.69.0 以 GPL-3.0 发布，不属于 MIT 许可范围，其许可证与对应源码链接见该文件。

## 声明

本项目为非官方工具，与米哈游没有任何关联；请勿用于商业用途或违反游戏用户协议的行为。
