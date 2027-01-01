// SPDX-License-Identifier: MIT
// Copyright (c) 2026 Capybara_sea

/** 以管理员身份运行，以及在游戏里应用配装、加锁解锁、加星标、强化圣遗物。 */

export const ingame = {
  settings: {
    title: "管理员权限",
    grant: "每次启动都以管理员身份运行",
    grantHint:
      "使用 pktmon 自动同步、在游戏中操作时，旅行日志需以管理员身份运行，未开启此项时会以管理员身份重新启动并请求确认。开启时确认一次，之后启动旅行日志、从旅行日志启动原神都不再询问。以管理员身份运行时，此电脑上的其他程序也可能借旅行日志获得管理员权限。",
    elevated: "当前以管理员身份运行。",
    notElevated: "当前以普通权限运行。",
    grantStates: {
      outdated: "旅行日志已更新，下次启动时需再确认一次。",
      ready: "已授权。",
    },
    unprotected:
      "无法授权：授权需在 Program Files 文件夹中存放旅行日志的副本，但此文件夹可能被其他程序更改。",
    unprotectedLeft:
      "旅行日志已停用授权，启动时不再以管理员身份运行：Program Files 文件夹可能被其他程序更改。原授权尚未删除，关闭此项即可删除。",
    folder: (folder: string) => `无法授权：文件夹“${folder}”中有其他文件，请移走后重试。`,
    declinedOn: "未获得管理员权限，未开启。",
    declinedOff: "未获得管理员权限，授权未删除。",
    failedOn: "授权失败，未开启",
    failedOff: "删除授权失败",
    restartDeclined: "未获得管理员权限，旅行日志仍以普通权限运行。",
    restartFailed: "以管理员身份重新启动失败",
    grantNeededBySchedule:
      "定时任务已开启：请先在 BetterGI 页的「定时任务」中关闭并保存开关，再关闭「每次启动都以管理员身份运行」。",
  },
  lock: {
    title: (lock: boolean, n: number) => `在游戏中${lock ? "加锁" : "解锁"} ${n} 件圣遗物`,
    titleOne: (lock: boolean, piece: string) =>
      lock ? `在游戏中为“${piece}”加锁` : `在游戏中解锁“${piece}”`,
    risk: "此功能会模拟鼠标点击和按键来操作游戏。旅行日志不修改游戏文件和内存，但这不代表没有风险。是否使用由你决定，风险由你自行承担。",
    acknowledge: "我已了解，继续",
    before: "开始前请确认：",
    steps: [
      "原神窗口为 16:9，且未开启 HDR。",
      "已开启自动同步，并在游戏中进入世界。",
      "开始后请勿移动鼠标。按鼠标右键或 Esc 可随时停止。",
    ],
    needElevation: "需以管理员身份运行旅行日志，才能向原神发送点击。",
    restart: "以管理员身份重新启动",
    start: "开始",
    cancel: "取消",
    stop: "停止",
    close: "关闭",
    running: (done: number, total: number) => `正在处理 ${done} / ${total}`,
    runningHint: "正在游戏中操作，请不要移动鼠标。按鼠标右键或 Esc 可随时停止。",
    doneAll: (n: number) => `已完成 ${n} 件。`,
    partial: (done: number, total: number) => `已完成 ${done} / ${total} 件。`,
    failures: {
      user: "检测到鼠标移动或停止键，已停止。",
      window: "原神窗口不在前台、位置改变或不是 16:9，已停止。",
      input: "Windows 未接受模拟点击，已停止。",
      cancelled: "已停止。",
      notBag: "未能打开背包的圣遗物页，未进行操作。请回到游戏世界后重试。",
      unknownScreen: "未能识别游戏当前的画面，已停止。请回到游戏世界或打开背包后重试。",
      covered: "游戏中出现弹窗，已停止操作。如弹窗仍未关闭，请关闭后重试。",
      notInOrder: "未能开启“按获得时间顺序展示5星圣遗物”，未进行操作。",
      noReply: "点击后未收到游戏的回应，已停止。",
      unexpected: "游戏的回应与预期不符，已停止。",
      unknown: "背包中有旅行日志尚未读取到的圣遗物，已停止。请等自动同步更新后重试。",
      notFound: "未在预期位置找到圣遗物，已停止。请等自动同步更新后重试。",
    } as Record<string, string>,
    changed: (piece: string) => `“${piece}”的锁定状态可能被临时改动，请在游戏中检查。`,
    changedStar: (piece: string) =>
      `“${piece}”原来带有星标，星标或锁定状态可能未恢复，请在游戏中检查。`,
    changedUnknown: "当时选中的圣遗物的锁定状态或星标可能已改变，请在游戏中检查。",
    starsLost: (n: number, names: string) =>
      `其中 ${n} 件带有星标，解锁后游戏会同时取消星标：${names}。`,
    separator: "、",
    startErrors: {
      notReading: "请先开启自动同步，并在游戏中进入世界。",
      busy: "已有操作正在进行。",
    } as Record<string, string>,
    startFailed: "无法开始",
  },
  locate: {
    button: "在游戏背包中定位",
    label: (piece: string) => `在游戏背包中定位“${piece}”`,
    title: (piece: string) => `在游戏背包中定位“${piece}”`,
    running: "正在游戏中定位",
    done: "已在背包中选中这件圣遗物。",
  },
  piece: { menu: "圣遗物操作", ingame: "在游戏中操作" },
  star: {
    add: "在游戏中加星标",
    remove: "在游戏中取消星标",
    addTitle: (piece: string) => `在游戏中为“${piece}”加星标`,
    removeTitle: (piece: string) => `在游戏中取消“${piece}”的星标`,
    addNote: "加星标后，游戏会同时锁定这件圣遗物。",
    removeNote: "取消星标不影响锁定状态。",
    added: "已在游戏中为这件圣遗物加上星标。",
    removed: "已在游戏中取消这件圣遗物的星标。",
    changed: (piece: string) => `“${piece}”的锁定状态或星标可能已改变，请在游戏中检查。`,
  },
  equip: {
    button: "在游戏中换上",
    buttonAll: (n: string) => `在游戏中换上（${n} 人）`,
    title: (name: string, n: number) => `在游戏中为${name}换上 ${n} 件圣遗物`,
    titleMany: (characters: number, n: number) =>
      `在游戏中为 ${characters} 个角色换上 ${n} 件圣遗物`,
    order: (names: string) => `按优先级从高到低依次为${names}换上。`,
    estimate: (minutes: number) => `估计需要约 ${minutes} 分钟。`,
    now: (name: string, at: number, n: number) => `正在为${name}换上（第 ${at} / ${n} 个角色）`,
    from: (names: string) => `将从${names}身上换下圣遗物。`,
    separator: "、",
    steps: [
      "原神窗口为 16:9，且未开启 HDR。",
      "已开启自动同步，并在游戏中停在大世界：未打开菜单，不在对话、战斗或过场动画中。",
      "开始后请勿移动鼠标。按鼠标右键或 Esc 可随时停止。",
    ],
    running: (done: number, total: number) => `已换上 ${done} / ${total} 件`,
    doneAll: (n: number) => `已换上 ${n} 件。`,
    partial: (done: number, total: number) => `已换上 ${done} / ${total} 件。`,
    stoppedAt: (name: string) => `停在${name}。`,
    failures: {
      user: "检测到鼠标移动或停止键，已停止。",
      window: "原神窗口不在前台、位置改变或不是 16:9，已停止。",
      input: "Windows 未接受模拟点击，已停止。",
      cancelled: "已停止。",
      notCharacters: "未能打开角色界面，已停止。请回到游戏世界后重试。",
      notGrid: "未能打开角色界面的筛选，已停止。",
      filtered: "未能关闭圣遗物列表的套装筛选，已停止。",
      notSorted: "未能重置圣遗物列表的排序，已停止。",
      noReply: "点击后未收到游戏的回应，已停止。",
      unexpected: "游戏的回应与预期不符，已停止。",
      unknown: "圣遗物列表中有旅行日志尚未读取到的圣遗物，已停止。请等自动同步更新后重试。",
      characterNotFound: "未在角色界面中找到该角色，已停止。",
      notList: "未能打开圣遗物列表，已停止。",
      notFound: "未在圣遗物列表中找到要换上的圣遗物，已停止。请等自动同步更新后重试。",
      notPutOn: "换上后未收到游戏的确认，已停止。",
    } as Record<string, string>,
    changedUnknown: "当时选中的武器或圣遗物的锁定状态或星标可能已改变，请在游戏中检查。",
    noData: "此快照不含自动同步写入的编号，无法在游戏中换上。请开启自动同步后重试。",
  },
  enhance: {
    title: (name: string, n: number) => `在游戏中为${name}强化 ${n} 件圣遗物`,
    cost: "消耗的强化素材和摩拉无法恢复。",
    steps: [
      "原神窗口为 16:9，未开启 HDR，游戏语言为简体中文。",
      "已开启自动同步，并在游戏中进入世界。",
      "需要保留的四星及以下圣遗物已在游戏中锁定，未锁定的会被用作强化素材。",
      "开始后请勿移动鼠标。按鼠标右键或 Esc 可随时停止。",
    ],
    running: (at: number, n: number) => `正在强化第 ${at} / ${n} 件`,
    levels: (from: number, to: number) => `+${from} → +${to}`,
    judging: "正在重新计算提升概率",
    used: (n: string) => `已消耗 ${n} 件圣遗物`,
    doneAll: (n: number) => `已完成 ${n} 件。`,
    outcomes: { top: "已升满", stopped: "已停止", left: "未完成" },
    settled: { dropped: "已标为废弃", useful: "对其他角色仍有用", checking: "正在核对" },
    spent: (n: string) => `共消耗 ${n} 件圣遗物。`,
    spentMora: (n: string, mora: string) => `共消耗 ${n} 件圣遗物、${mora} 摩拉。`,
    pending: "强化素材可能已放入但尚未消耗。在游戏中按 Esc 退出强化界面即可取消放入。",
    unread: "最后一次强化可能已生效，请在游戏中确认。",
    settingsChanged: (nextTier: boolean, fiveStars: boolean) => {
      const changes = [
        ...(nextTier ? ["开启阶段放入"] : []),
        ...(fiveStars ? ["关闭“可快捷放入5星圣遗物作为强化素材”"] : []),
      ]
      return `已在“放入设置”中${changes.join("，并")}。`
    },
    nextTierClicked: "已点击“放入设置”中阶段放入的开关，未确认是否已开启，请在游戏中确认。",
    fiveStarsClicked:
      "已点击“放入设置”中“可快捷放入5星圣遗物作为强化素材”的开关，未确认是否已关闭，请在游戏中确认。",
    unlocked: (n: string) =>
      `有 ${n} 件配装选用的四星及以下圣遗物未锁定或尚未读取到，未开始强化。请在游戏中锁定，等自动同步更新后重试。`,
    notRead: (n: string) =>
      `自动同步未读取到 ${n} 件要强化的圣遗物，未开始强化。请等自动同步更新后重试。`,
    other: (piece: string) => `有一次强化作用于“${piece}”，而不是所选的圣遗物，请在游戏中检查。`,
    otherUnknown: "有一次强化作用于其他圣遗物，请在游戏中检查。",
    failures: {
      notBag: "未能打开背包的圣遗物页，已停止，未再放入强化素材。请回到游戏世界后重试。",
      notInOrder:
        "未能开启“按获得时间顺序展示5星圣遗物”，已停止，未再放入强化素材。请在游戏中手动开启后重试。",
      notEnhance: "未能识别强化界面，已停止。请在游戏中确认当前画面后重试。",
      unstaged:
        "强化界面的按钮不是“阶段放入”，已停止，未再放入强化素材。请在“放入设置”中手动开启阶段放入后重试。",
      otherStars:
        "未能确认素材星级不含 5 星，已停止，未再放入强化素材。请在“阶段放入”左侧选择“4星及以下素材”或更低星级后重试。",
      settingsUnread:
        "未能识别“放入设置”，已停止，未放入强化素材。请在游戏中手动开启阶段放入并关闭“可快捷放入5星圣遗物作为强化素材”，关闭该窗口后重试。",
      notTurnedOn:
        "点击后未能确认阶段放入已开启，已停止，未放入强化素材。请在游戏中手动开启，关闭“放入设置”窗口后重试。",
      notTurnedOff:
        "点击后未能确认“可快捷放入5星圣遗物作为强化素材”已关闭，已停止，未放入强化素材。请在游戏中手动关闭该项和“放入设置”窗口后重试。",
      settingsOpen: "未能关闭“放入设置”窗口，已停止，未放入强化素材。请在游戏中手动关闭后重试。",
      noLevel: "按 F 键强化后未收到游戏的回应，已停止。强化素材或摩拉可能不足。",
      otherLevelled: "游戏强化的不是所选的圣遗物，已停止。",
      noVerdict: "未能及时算出是否继续强化，已停止，未再放入强化素材。",
    },
  },
  picker: {
    bar: "在游戏中加锁或解锁",
    pick: "选择",
    done: "完成",
    picked: (n: number) => `已选 ${n} 件`,
    pickShown: (n: number) => `选择当前显示的 ${n} 件`,
    clear: "清除选择",
    lock: "在游戏中加锁",
    unlock: "在游戏中解锁",
    hint: "仅五星圣遗物可在游戏中加锁、解锁。",
    nothing: "所选圣遗物均已是所需状态。",
    noUid: "此快照不含 UID，无法在游戏中操作。",
    toggle: (name: string) => `选择 ${name}`,
  },
}
