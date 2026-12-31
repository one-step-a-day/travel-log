// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** The Challenges page's text. */
export const challengePage = {
  /** The line under the title. */
  summary: (n: number) => `近两年 ${n} 期`,
  updatedBy: "在游戏中打开深境螺旋的「挑战回顾」后更新",
  source: "最近两年的记录来自游戏中的「挑战回顾」",
  emptyTitle: "未读取到往期记录",
  emptyBody:
    "开启自动同步后，在游戏中打开深境螺旋的「挑战回顾」，旅行日志会读取最近两年每一期的星数、出战角色和各项数据。",
  /** The details of all periods, and the row that shows them. */
  overview: "各期总览",
  tiles: { recorded: "有记录", full: "满星", streak: "最长连续满星", average: "平均星数" },
  periodCount: (n: number) => `${n} 期`,
  starsChart: "各期星数",
  starsChartHint: "点击柱子查看该期",
  ranking: "累计出战",
  rankingHint: "按各期出战次数前四名累计",
  inPeriods: (n: number) => `上榜 ${n} 期`,
  records: "最高纪录",
  lineups: "阵容变迁",
  lineupsHint: "各期出战最多的角色，颜色越鲜明次数越多",
  moreCharacters: (n: number) => `另有 ${n} 名角色上榜`,
  current: "本期",
  unknownDates: "日期未知",
  stars: "星数",
  sincePrevious: "较上期",
  picked: "出战次数",
  pickedNote: "等级、命座和武器取自当前快照",
  build: (level: number, constellation: number) => `${level} 级 · ${constellation} 命`,
  level: (level: number) => `${level} 级`,
  newPick: "新上榜",
  times: (n: number) => `${n} 次`,
  /** As the game's Challenge Summary names it, and the figures in it. */
  stats: "战斗数据榜",
  figures: {
    defeats: "最多击破数",
    strike: "最强一击",
    damageTaken: "承受最多伤害",
    skills: "元素战技施放数",
    bursts: "元素爆发次数",
  },
  /** On the small bars under each figure. */
  barsHint: "小柱为各期对比",
  /** Where a figure stands among the periods. */
  best: "最高",
  rank: (rank: number, of: number) => `第 ${rank} / ${of}`,
  /** A period's stars, floor by floor and chamber by chamber. */
  chambers: "各间星数",
  chambersHint: "仅在该期内同步过才可读取",
  floor: (n: number) => `第 ${n} 层`,
  /** A chamber, as "12-3", with its stars. */
  chamberStars: (chamber: string, stars: number, of: number) => `${chamber} · ${stars} / ${of} 星`,
  /** Under a period the record book lacks. */
  runningNote: "本期结束后，在游戏中打开「挑战回顾」即可读取出战次数和各项数据。",
  endedNote: "在游戏中打开「挑战回顾」后，即可读取出战次数和各项数据。",
  /** Under a period the record book lists without picked characters or figures. */
  noDetail: "未读取到这一期的出战次数和各项数据。",
  /** Of the challenges whose periods are seasons. */
  onRecord: (n: number) => `${n} 期有记录`,
  unknownSeason: "未收录的一期",
  /** What the kept snapshots tell of the Theater and the Abyss could not be read. */
  historyFailed: "读取保存的快照失败",
  /** The tabs that switch between the challenges. */
  viewLabel: "挑战类型",
  /** The Stygian Onslaught's seasons, from the game's Battle Records Review. */
  stygian: {
    updatedBy: "在游戏中打开幽境危战的「战绩回顾」后更新",
    emptyTitle: "未读取到往期记录",
    emptyBody:
      "开启自动同步后，在游戏中打开幽境危战的「战绩回顾」，旅行日志会读取每一期的难度、用时、队伍和各项数据。",
    tiles: { recorded: "有记录", cleared: "全部通过", hardest: "最高难度", fastest: "最快总耗时" },
    fastestHint: (difficulty: string) => `${difficulty}难度各场全部通过的最短总耗时`,
    medals: "徽章",
    medalsHint: "每期计最高的一枚",
    /** What the last medal is given for. */
    perilous: "极限目标",
    perilousHint: (difficulty: string, seconds: number) =>
      `单人挑战${difficulty}难度，${seconds} 秒内完成全部战斗`,
    medal: (difficulty: string, perilous: boolean) =>
      perilous ? `${difficulty} · 极限目标` : difficulty,
    chart: "各期难度",
    chartHint: "柱下为总耗时或通过场数，点击柱子查看该期",
    ranking: "常用角色",
    rankingHint: "单人挑战和多人挑战的每一场都计入",
    fights: (n: number) => `${n} 场`,
    inSeasons: (n: number) => `出战 ${n} 期`,
    difficulty: "难度",
    constellation: (n: number) => `${n} 命`,
    solo: "单人挑战",
    coop: "多人挑战",
    coopNote: "仅显示自己的队伍",
    setAt: (date: string) => `记录于 ${date}`,
    fight: (n: number) => `第 ${n} 场`,
    figures: { strike: "最强一击", damage: "最高总伤害" },
  },
  /** The Imaginarium Theater's seasons, as Past Performances and the kept snapshots tell them. */
  theater: {
    source: "取自旅行日志保存的快照，每期取最后一份",
    updatedBy: "在游戏中打开幻想真境剧诗的「演出回顾」后更新",
    reading: "正在读取保存的快照",
    emptyTitle: "未读取到剧诗记录",
    emptyBody:
      "开启自动同步后，在游戏中打开幻想真境剧诗的「演出回顾」，即可读取游戏保留的各期记录和出演阵容；此后每一期也会随快照留下记录。",
    tiles: { recorded: "有记录", full: "星章全满", level: "最高难度", stars: "累计星章" },
    chart: "各期星章",
    chartHint: "点击柱子查看该期",
    note: "游戏登录时只提供本期的进度，这里每一期取自旅行日志保存的最后一份快照。开启自动同步后，在游戏中打开幻想真境剧诗的「演出回顾」，即可读取游戏保留的各期记录和出演阵容。",
    noteReviewed:
      "各期取自游戏的「演出回顾」，记录的是该期最好的一次演出，再次打开「演出回顾」后更新，游戏不再列出的期次沿用此前读取的记录。未读取过的期次，以及此后打出更好成绩的期次，取自旅行日志保存的最后一份快照，没有出演阵容。",
    seenAt: (date: string) => `取自 ${date} 的快照`,
    fromReview: "取自游戏的「演出回顾」",
    seasons: "各期记录",
    level: "难度",
    acts: "通过幕数",
    stella: "明星挑战星章",
    notPlayed: "未挑战",
    guests: "特邀角色",
    openers: "开幕角色",
    alternates: "待命角色",
    guestRing: "金色边框为本期的特邀角色",
    cast: "出演角色",
    arcana: "圣牌挑战",
    marks: { supporting: "助演", trial: "试用" },
    markTips: { supporting: "好友的助演角色", trial: "试用角色" },
  },
}
