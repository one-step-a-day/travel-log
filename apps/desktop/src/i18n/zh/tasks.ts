// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** The to-do and the resin cards, and the planner's upgrade panel. */

export const tasks = {
  countdown: {
    days: (days: number, hours: number) => `${days} 天 ${hours} 小时`,
    hours: (hours: number, minutes: number) => `${hours} 小时 ${minutes} 分`,
    minutes: (minutes: number) => `${minutes} 分`,
  },
  todo: "待办",
  tabsLabel: "任务分类",
  tabs: { all: "全部", standing: "常驻", events: "活动", custom: "自定义" },
  hideDone: "仅显示未完成",
  shown: "显示的任务",
  shownHint: "选择待办卡中显示哪些任务。自定义任务始终显示，可在此编辑。",
  newTask: "新建任务",
  noUid: "此快照不含 UID，无法手动勾选或添加自定义任务。",
  loadFailed: (error: string) => `读取任务失败：${error}`,
  saveFailed: (error: string) => `保存任务失败，最近的更改尚未保存：${error}`,
  empty: "暂无任务",
  allDone: "所有任务均已完成",
  noneDue: "任务均已完成或未到时间",
  customEmpty: "暂无自定义任务，可点击右上角的“+”添加。",
  auto: "按快照自动判断",
  autoOff: "已关闭自动判断，需手动勾选",
  autoTip: "按快照自动判断。点击可关闭，改为手动勾选",
  autoOffTip: "已关闭自动判断，需手动勾选。点击可恢复自动判断",
  lockedTick: "按快照自动判断。如需手动勾选，请点击右侧的同步标志",
  markLabel: (task: string, state: string) => `${task}：${state}`,
  /** A row's clock: it comes due by itself. */
  notDue: "未到时间",
  more: (n: number) => `还有 ${n} 项`,
  standing: {
    commissions: "每日委托",
    welkin: "空月祝福",
    expeditions: "探索派遣",
    transformer: "参量质变仪",
    realm: "洞天宝钱",
    abyss: "深境螺旋",
    theater: "幻想真境剧诗",
    stygian: "幽境危战",
    battlePass: "纪行每周任务",
    reputation: "声望",
    shop: "派蒙的小卖部",
    arRewards: "冒险等阶奖励",
  },
  /** On hover over a row's name: what the task is. */
  standingTips: {
    commissions: "每天完成委托后，可向冒险家协会的凯瑟琳领取奖励。领取后算完成。",
    welkin: "空月祝福生效期间，每日首次登录时发放原石。",
    expeditions: "角色归来后，可收取奖励并重新派遣。",
    transformer: "冷却结束后可再次使用。",
    realm: "存满后不再增加，可在尘歌壶中领取。",
    abyss: "获得本期全部渊星后算完成。",
    theater: "获得本期全部星章后算完成。",
    stygian: "以难度 5 及以上通过全部战斗后算完成。",
    battlePass: "完成纪行的每周任务，领取纪行经验（每周上限 10,000）。",
    reputation: "各地区声望每周的悬赏和委托任务，完成后积累声望经验。",
    shop: "每月可在商城的「派蒙的小卖部」用无主的星尘兑换纠缠之缘、相遇之缘各 5 个，每月 1 日刷新。",
    arRewards: "冒险等阶每提升一级，可领取一次等阶奖励。",
  },
  groupTips: {
    limited: "版本限时活动，可在游戏的「活动」页面查看玩法和奖励。",
    gcg: "七圣召唤的限时活动，可在游戏的「活动」页面查看。",
    challenge: "定期开放的挑战玩法，可在游戏的「活动」页面查看。",
    quest: "限时开放的任务或区域，可在游戏的「活动」页面前往。",
    trial: "限时试用当期祈愿角色，完成试用战斗可领取原石。",
    banner: "游戏内的宣传页（如新角色、新首领），通常无需完成。",
    notice: "游戏公告中列出、快照中未读取到的活动（如网页活动、地脉移涌），需手动勾选。",
  },
  detail: {
    count: (done: number | string, total: number | string) => `${done}\u00a0/\u00a0${total}`,
    fate: (name: string, bought: number, limit: number) => `${name} ${bought}\u00a0/\u00a0${limit}`,
    toCollect: (n: number) => `${n} 个可收取`,
    welkinLeft: (days: number) => `剩 ${days} 天`,
    arRewards: (n: number) => (n > 0 ? `可领取 ${n} 个` : "暂无可领取"),
    separator: " · ",
  },
  /** A row's time, where it is not the time left. */
  times: {
    /** The first of the characters still out on expeditions. */
    rest: (time: string) => `其余 ${time}`,
    aboutDays: (n: number) => `约 ${n} 天`,
    aboutHours: (n: number) => `约 ${n} 小时`,
    withinHour: "1 小时内",
  },
  eventUnnamed: (id: number) => `活动 ${id}`,
  eventTags: { quest: "任务", exploration: "世界探索" },
  groups: {
    limited: "限时活动",
    gcg: "七圣召唤",
    challenge: "挑战",
    quest: "任务和区域",
    trial: "试用角色",
    banner: "横幅宣传",
    notice: "公告中的活动",
  },
  repeat: {
    daily: "每天",
    weekly: "每周",
    days: (n: number) => `每 ${n} 天`,
  },
  byDone: "（按完成日计算）",
  shownSections: { standing: "常驻", events: "活动", custom: "自定义" },
  shownLabel: (name: string) => `显示 ${name}`,
  edit: (name: string) => `编辑 ${name}`,
  noCustom: "暂无自定义任务",
  dialog: {
    newTitle: "新建任务",
    editTitle: "编辑任务",
    name: "名称",
    repeat: "重复",
    repeats: { daily: "每天", weekly: "每周", days: "每 N 天" },
    days: "间隔天数",
    daysUnit: "天",
    startDay: "开始日",
    anchor: "计算起点",
    anchors: { start: "开始日", done: "完成日" },
    anchorHint: {
      start: "从开始日起按固定周期重复。",
      done: "完成后间隔一个周期再次出现。",
    },
    dayHint: (reset: string) => `日期按每日 ${reset} 刷新划分。`,
    note: "备注",
    save: "保存",
    cancel: "取消",
    delete: "删除",
    deleteAsk: "删除此任务？删除后无法恢复。",
  },
}

export const resinPlan = {
  title: "今日体力",
  notRead: "未读取到",
  fullIn: (duration: string) => `约 ${duration}后回满`,
  full: "已回满",
  usable: "每日刷新前共可用",
  usableTip: (now: number, gain: number) => `现有 ${now}，每日刷新前还会恢复 ${gain}`,
  halves: "周本减半",
  halvesLeft: (n: number) => `剩 ${n} 次`,
  item: (name: string, count: number) => `${name} ${count}`,
  /** In the cut's place where the day's resin reaches every row: what nothing takes. */
  spare: (n: number) => `今天的体力剩余 ${n}`,
  ready: (n: number) => `材料已够，可升级 ${n} 项`,
  planner: "规划",
  tags: {
    weeklyBoss: "周本",
    book: "天赋 · 今日开放",
    weapon: "武器 · 今日开放",
    boss: "Boss",
    blossom: "地脉",
    rest: "剩余体力",
  },
  /** A domain series by what its tiers' names share. */
  series: (names: readonly string[], _shown: string) => {
    let shared = names[0] ?? ""
    for (const name of names) while (!name.startsWith(shared)) shared = shared.slice(0, -1)
    return shared.replace(/[的之].?$/, "")
  },
  for: "给",
  short: (n: string) => `缺 ${n}`,
  runs: (n: number) => `${n} 次`,
  aboutRuns: (n: number) => `约 ${n} 次`,
  inAll: (n: number) => `共约 ${n} 次`,
  half: "减半",
  condensed: (n: number) => `×${n}`,
  cut: "今天的体力到这里",
  /** After the cut's words: the resin too little for the next row. */
  cutLeft: (n: number) => `剩余 ${n}`,
  more: (n: number) => `另有 ${n} 项`,
  training: {
    title: "砺行修远",
    value: (spent: number, goal: number) => `${spent} / ${goal}`,
    tip: "今日已消耗的原粹树脂（浓缩树脂不计）",
  },
  burst: {
    title: "紊乱爆发期",
    left: (time: string) => `剩余 ${time}`,
    modes: { all: "圣遗物", prestige: "1200 勋望" },
    /** Beside the time left: what the chosen way means for the rows below. */
    notes: { all: "以下各项可暂缓", prestige: "目标 1200，平均每天 120" },
    all: "全部用于圣遗物：在幽境危战完成困难及以上难度的战斗后，于紊乱地脉花消耗树脂领取自选祝圣秘境的奖励。爆发期结束前，下方各项可暂缓。",
    prestige:
      "优先累计 1200 勋望：先在紊乱地脉花累计消耗 1200 树脂（整期 10 天，平均每天 120）领取启圣之尘，其余树脂按下方顺序使用。",
  },
  anyBoss: {
    name: "任选",
    note: "规划所需之外，本周减半仍有剩余",
  },
  rest: { artifacts: "圣遗物秘境", note: "按“剩余体力”的设置安排" },
  settings: {
    title: "今日体力设置",
    condensed: {
      title: "浓缩树脂",
      name: "计入浓缩树脂",
      note: "用于秘境和地脉之花，1 个抵 3 次",
    },
    weekly: {
      title: "周本",
      which: "本周打哪些",
      halves: { plan: "仅规划需要", all: "打满减半次数" },
      fullPrice: "减半用完后继续打",
      fullPriceNote: "仅限规划缺少的材料，每次 60 体力",
    },
    other: {
      title: "其他",
      rest: "剩余体力",
      restNote: "规划所需打完后仍有剩余时",
      uses: { none: "不安排", artifacts: "圣遗物秘境", mora: "摩拉", exp: "角色经验" },
    },
  },
  places: {
    weekly: "周本",
    worldBoss: "世界 Boss",
  },
  tomorrow: (names: string) => `明日开放：${names}`,
  blossomParts: { exp: "角色经验", mora: "摩拉" },
  free: (parts: string) => `不花体力：${parts}`,
  freeParts: {
    specialty: (n: number) => `区域特产 ${n} 种`,
    enemy: (n: number) => `怪物掉落 ${n} 种`,
    weaponExp: "武器经验（锻造）",
  },
  /** With nothing of the plan to list: why, then what to do about it. */
  empty: {
    noPlan: "暂无养成目标",
    noPlanDetail: "在“规划”添加角色或武器的目标后，这里列出今天的体力打什么。",
    allOff: "规划中的目标均已停用",
    enough: "规划所需材料均已足够",
    notToday: "今天没有需要消耗体力的规划材料",
  },
  planFailed: (error: string) => (error ? `读取规划失败：${error}` : "读取规划失败"),
}

export const upgrade = {
  title: "可升级",
  ascend: (from: string, to: string) => `突破 ${from} → ${to}`,
  level: (from: string, to: string) => `等级 ${from} → ${to}`,
  recipeKinds: { combine: "合成", convert: "转换" },
  times: (count: string) => `×${count}`,
  /** Read out in place of the recipe's plus and arrow. */
  and: "和",
  makes: "得到",
  none: "暂无可升级的目标",
}
