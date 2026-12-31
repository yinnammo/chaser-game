import type { CategoryId } from '../engine/types';

export type Locale = 'en' | 'zh-TW';

export interface CategoryStrings {
  readonly label: string;
  readonly subLabel: string;
  readonly ruleSummary: string;
}

export interface Messages {
  readonly appTitle: string;
  readonly dateLocale: string;
  readonly categories: Record<CategoryId, CategoryStrings>;
  readonly landing: {
    readonly subtitle: string;
    readonly soloTitle: string;
    readonly soloDesc: string;
    readonly vsAiTitle: string;
    readonly vsAiDesc: string;
    readonly start: string;
    readonly best: (score: number) => string;
    readonly inProgress: (round: number) => string;
    readonly record: (w: number, l: number, d: number) => string;
    readonly quickRules: string;
    readonly rulesLine1: string;
    readonly rulesLine2Before: string;
    readonly rulesLine2NoUpper: string;
    readonly rulesLine2Middle: string;
    readonly rulesLine2NoThree: string;
    readonly rulesLine3Before: string;
    readonly rulesLine3Choice: string;
    readonly rulesLine3Middle: string;
    readonly rulesLine3TwoPairs: string;
    readonly rulesLine3After: string;
    readonly rulesLine4Straight: string;
    readonly rulesLine4Even: string;
    readonly rulesLine4Chase: string;
    readonly toggleLangAria: string;
  };
  readonly topBar: {
    readonly home: string;
    readonly rules: string;
    readonly coach: string;
    readonly history: string;
    readonly settings: string;
    readonly roundAria: (label: string) => string;
    readonly yourTurn: string;
    readonly aiTurn: string;
    readonly over: string;
    readonly controlsAria: string;
  };
  readonly scoreStrip: {
    readonly score: string;
    readonly best: string;
    readonly finalScore: string;
    readonly rollToStart: string;
    readonly tapGoldCell: string;
    readonly you: string;
    readonly ai: string;
    readonly tie: string;
    readonly std: string;
    readonly mst: string;
    readonly soloAria: string;
    readonly matchAria: string;
  };
  readonly ticker: {
    readonly matchWin: string;
    readonly matchLoss: string;
    readonly matchDraw: string;
    readonly coinAiFirst: string;
    readonly coinYouFirst: string;
    readonly aiThinking: string;
    readonly yourRoll: string;
    readonly yourPick: string;
    readonly aiRolled: (dice: string) => string;
    readonly aiLocked: (vals: string) => string;
    readonly aiRerollingAll: string;
    readonly aiKeptReroll: (kept: string, dice: string) => string;
    readonly aiRerolledAll: (dice: string) => string;
    readonly aiScored: (cat: string, score: number) => string;
  };
  readonly scorecard: {
    readonly soloAria: string;
    readonly matchAria: string;
    readonly specials: string;
    readonly beans: string;
    readonly pts: string;
    readonly you: string;
    readonly ai: string;
    readonly scoreZeroAria: (label: string) => string;
    readonly scorePtsAria: (label: string, pts: number) => string;
    readonly committedAria: (label: string, pts: number) => string;
    readonly emptyAria: (label: string) => string;
    readonly latest: string;
  };
  readonly dice: {
    readonly trayAria: string;
    readonly groupAria: string;
    readonly heldBadge: string;
    readonly keepBadge: string;
    readonly hintUnrolled: string;
    readonly hintTapToHold: string;
    readonly hintHeldCount: (n: number) => string;
    readonly hintPickScore: string;
    readonly hintAiTurn: string;
    readonly rollLeft: (left: number) => string;
    readonly pickScore: string;
    readonly unlockDie: string;
    readonly aiTurnBtn: string;
    readonly playAgain: string;
    readonly newMatch: string;
    readonly undo: string;
    readonly skip: string;
    readonly undoTitleActive: string;
    readonly undoTitleDisabled: string;
    readonly skipTitleActive: string;
    readonly skipTitleDisabled: string;
    readonly dieUnrolledAria: (num: number) => string;
    readonly dieRolledAria: (
      num: number,
      val: number,
      held: boolean,
      suggested: boolean,
    ) => string;
  };
  readonly rulesModal: {
    readonly title: string;
    readonly closeAria: string;
    readonly calloutTitle: string;
    readonly bullet1: string;
    readonly bullet2: string;
    readonly bullet3: string;
    readonly bullet4: string;
    readonly specials: string;
    readonly beans: string;
  };
  readonly settings: {
    readonly title: string;
    readonly closeAria: string;
    readonly mode: string;
    readonly solo: string;
    readonly vsAi: string;
    readonly aiDifficulty: string;
    readonly standard: string;
    readonly master: string;
    readonly aiSpeed: string;
    readonly speedFast: string;
    readonly speedNormal: string;
    readonly language: string;
    readonly newMatch: string;
    readonly newGame: string;
  };
  readonly coach: {
    readonly title: string;
    readonly advisory: string;
    readonly closeAria: string;
    readonly postMoveReview: string;
    readonly on: string;
    readonly off: string;
    readonly aiPaused: string;
    readonly gameOver: (score: number) => string;
    readonly remainingEv: string;
    readonly projectedFinal: string;
    readonly optimalProjected: string;
    readonly top3Aria: string;
    readonly tip: string;
    readonly rerollAll: string;
    readonly keepReroll: (kept: string, count: number) => string;
    readonly scoreAction: (cat: string, pts: number) => string;
    readonly evPrefix: (val: string) => string;
    readonly reviewAria: string;
    readonly dismissReviewAria: string;
    readonly optimal: string;
    readonly minorLoss: string;
    readonly mistake: string;
    readonly bestPrefix: (label: string) => string;
  };
  readonly confirm: {
    readonly cancel: string;
    readonly zeroTitle: string;
    readonly zeroMessage: (label: string) => string;
    readonly zeroConfirm: string;
    readonly newMatchTitle: string;
    readonly newGameTitle: string;
    readonly newMatchMsg: string;
    readonly newGameMsg: string;
    readonly newMatchConfirm: string;
    readonly newGameConfirm: string;
    readonly diffTitle: string;
    readonly diffMsg: (label: string) => string;
    readonly diffConfirm: string;
  };
  readonly gameOver: {
    readonly soloAria: string;
    readonly soloTitle: string;
    readonly newBest: string;
    readonly finalScore: string;
    readonly playAgain: string;
    readonly inspectBoard: string;
    readonly undoLast: string;
    readonly matchAria: string;
    readonly win: string;
    readonly loss: string;
    readonly draw: string;
    readonly newMatch: string;
  };
  readonly history: {
    readonly soloTitle: string;
    readonly soloSubtitle: string;
    readonly closeAria: string;
    readonly personalBest: string;
    readonly soloEmptyTitle: string;
    readonly soloEmptyText: string;
    readonly matchTitle: string;
    readonly matchSubtitle: string;
    readonly closeMatchAria: string;
    readonly recordAria: string;
    readonly wins: string;
    readonly losses: string;
    readonly draws: string;
    readonly matchEmptyTitle: string;
    readonly matchEmptyText: string;
    readonly winShort: string;
    readonly lossShort: string;
    readonly drawShort: string;
    readonly categoryCol: string;
    readonly youCol: string;
    readonly aiCol: string;
  };
}

export const MESSAGES: Record<Locale, Messages> = {
  en: {
    appTitle: 'Chaser — Dice Strategy Game',
    dateLocale: 'en-US',
    categories: {
      chase_off: {
        label: 'Chase Off',
        subLabel: '5 kind · 50',
        ruleSummary: '5 of a kind · 50 pts',
      },
      straight: {
        label: 'Straight',
        subLabel: '1-2-3-4-5 · 40',
        ruleSummary: '1-2-3-4-5 · 40 pts',
      },
      even_straight: {
        label: 'Even Str.',
        subLabel: '2-3-4-5-6 · 30',
        ruleSummary: '2-3-4-5-6 · 30 pts',
      },
      four_dice: {
        label: 'Four Dice',
        subLabel: '4+ kind · Sum',
        ruleSummary: '4+ of a kind · Sum of all 5',
      },
      full_house: {
        label: 'Full House',
        subLabel: '3+2 / 5 · Sum',
        ruleSummary: '3+2 or 5 of a kind · Sum',
      },
      choice: {
        label: 'Choice',
        subLabel: '2+ pairs · Sum',
        ruleSummary: 'At least 2 pairs · Sum',
      },
      six_beans: {
        label: '6 Beans',
        subLabel: 'Sum of 6s',
        ruleSummary: 'Sum of 6s · 0–30',
      },
      five_beans: {
        label: '5 Beans',
        subLabel: 'Sum of 5s',
        ruleSummary: 'Sum of 5s · 0–25',
      },
      four_beans: {
        label: '4 Beans',
        subLabel: 'Sum of 4s',
        ruleSummary: 'Sum of 4s · 0–20',
      },
      three_beans: {
        label: '3 Beans',
        subLabel: 'Sum of 3s',
        ruleSummary: 'Sum of 3s · 0–15',
      },
      two_beans: {
        label: '2 Beans',
        subLabel: 'Sum of 2s',
        ruleSummary: 'Sum of 2s · 0–10',
      },
      aces: {
        label: 'Aces',
        subLabel: 'Sum of 1s',
        ruleSummary: 'Sum of 1s · 0–5',
      },
    },
    landing: {
      subtitle: '12-round tabletop dice game · Exact EV coach & dual AI',
      soloTitle: 'Solo Mode',
      soloDesc: 'Chase the 315-pt max with undo support and live EV coaching.',
      vsAiTitle: 'Vs. AI Mode',
      vsAiDesc:
        'Alternating 12-round match against Standard (~145) or Master (~175) AI.',
      start: 'Start',
      best: (score) => `Best: ${score}`,
      inProgress: (round) => `In Progress · R${round}/12`,
      record: (w, l, d) => `${w}W · ${l}L · ${d}D`,
      quickRules: 'Quick Rules',
      rulesLine1: '12 rounds, up to 3 rolls per turn. Max score: 315.',
      rulesLine2Before: 'Unlike Yahtzee: ',
      rulesLine2NoUpper: 'no upper bonus',
      rulesLine2Middle: ' and ',
      rulesLine2NoThree: 'no 3-of-a-kind',
      rulesLine3Before: '',
      rulesLine3Choice: 'Choice',
      rulesLine3Middle: ' requires at least ',
      rulesLine3TwoPairs: '2 pairs',
      rulesLine3After: ' (sum of all 5).',
      rulesLine4Straight: 'Straight (1-2-3-4-5) = 40',
      rulesLine4Even: 'Even Str. (2-3-4-5-6) = 30',
      rulesLine4Chase: 'Chase Off (5 of a kind) = 50',
      toggleLangAria: 'Switch language to Traditional Chinese',
    },
    topBar: {
      home: 'Home',
      rules: 'Rules',
      coach: 'Strategy Coach',
      history: 'History',
      settings: 'Settings',
      roundAria: (label) => `Round ${label}`,
      yourTurn: 'YOUR TURN',
      aiTurn: 'AI TURN',
      over: 'OVER',
      controlsAria: 'Game controls',
    },
    scoreStrip: {
      score: 'SCORE',
      best: 'BEST',
      finalScore: 'Final score',
      rollToStart: 'Roll to start',
      tapGoldCell: 'Tap a gold cell',
      you: 'YOU',
      ai: 'AI',
      tie: 'TIE',
      std: 'STD',
      mst: 'MST',
      soloAria: 'Score summary',
      matchAria: 'Match scoreboard',
    },
    ticker: {
      matchWin: 'Match over · You win!',
      matchLoss: 'Match over · AI wins',
      matchDraw: 'Match over · Draw',
      coinAiFirst: 'Coin toss: AI goes first',
      coinYouFirst: 'Coin toss: You go first',
      aiThinking: 'AI is thinking...',
      yourRoll: 'Your turn · Roll to begin',
      yourPick: 'Your turn · Hold dice or pick a score',
      aiRolled: (dice) => `AI rolled [${dice}]`,
      aiLocked: (vals) => `AI held [${vals}]`,
      aiRerollingAll: 'AI rerolling all 5 dice',
      aiKeptReroll: (kept, dice) => `AI kept [${kept}] → [${dice}]`,
      aiRerolledAll: (dice) => `AI rerolled all 5 → [${dice}]`,
      aiScored: (cat, score) => `AI scored ${cat} (${score})`,
    },
    scorecard: {
      soloAria: 'Scorecard',
      matchAria: 'Vs. AI Scorecard',
      specials: 'SPECIALS',
      beans: 'BEANS',
      pts: 'PTS',
      you: 'YOU',
      ai: 'AI',
      scoreZeroAria: (label) => `Score ${label} for 0 points (requires confirmation)`,
      scorePtsAria: (label, pts) => `Score ${label} for ${pts} points`,
      committedAria: (label, pts) => `${label}: ${pts} points`,
      emptyAria: (label) => `${label}: empty`,
      latest: 'latest',
    },
    dice: {
      trayAria: 'Dice Tray',
      groupAria: '5 Dice',
      heldBadge: 'HELD',
      keepBadge: 'KEEP ▼',
      hintUnrolled: 'Roll to start your turn',
      hintTapToHold: 'Tap dice to hold',
      hintHeldCount: (n) => `${n} held · tap to release`,
      hintPickScore: 'Out of rolls · pick a score',
      hintAiTurn: 'AI turn in progress...',
      rollLeft: (left) => `ROLL · ${left} LEFT`,
      pickScore: 'PICK A SCORE',
      unlockDie: 'UNLOCK A DIE',
      aiTurnBtn: 'AI TURN...',
      playAgain: 'PLAY AGAIN',
      newMatch: 'NEW MATCH',
      undo: 'Undo',
      skip: 'Skip',
      undoTitleActive: 'Undo last score (Z)',
      undoTitleDisabled: 'No score to undo',
      skipTitleActive: 'Skip AI turn animation',
      skipTitleDisabled: 'Available during AI turn',
      dieUnrolledAria: (num) => `Die ${num}, not rolled`,
      dieRolledAria: (num, val, held, suggested) =>
        `Die ${num}, value ${val}, ${held ? 'held' : 'unlocked'}${suggested ? ', coach suggested keep' : ''}`,
    },
    rulesModal: {
      title: 'Scoring Rules',
      closeAria: 'Close rules',
      calloutTitle: 'Key Chaser Differences',
      bullet1: '12 rounds, up to 3 rolls per turn. Max score: 315.',
      bullet2: 'No upper bonus and no 3-of-a-kind category.',
      bullet3: 'Choice requires at least 2 pairs (sum of all 5).',
      bullet4: 'Straight (1–5) = 40 pts; Even Str. (2–6) = 30 pts.',
      specials: 'Specials',
      beans: 'Beans',
    },
    settings: {
      title: 'Table Settings',
      closeAria: 'Close settings',
      mode: 'Mode',
      solo: 'Solo',
      vsAi: 'Vs. AI',
      aiDifficulty: 'AI Difficulty',
      standard: 'Standard',
      master: 'Master',
      aiSpeed: 'AI Speed',
      speedFast: 'Fast (150ms)',
      speedNormal: 'Normal (550ms)',
      language: 'Language',
      newMatch: 'New Match',
      newGame: 'New Game',
    },
    coach: {
      title: 'Strategy Coach',
      advisory: 'Advisory',
      closeAria: 'Close coach',
      postMoveReview: 'Post-move Review',
      on: 'ON',
      off: 'OFF',
      aiPaused: 'AI turn in progress. Coach is paused.',
      gameOver: (score) => `Game over. Final score: ${score}.`,
      remainingEv: 'Remaining EV',
      projectedFinal: 'Projected Final',
      optimalProjected: 'Optimal Projected Total',
      top3Aria: 'Top 3 options',
      tip: 'Tap a Keep suggestion to mark dice with a teal KEEP badge.',
      rerollAll: 'Reroll all 5',
      keepReroll: (kept, count) => `Keep [${kept}], reroll ${count}`,
      scoreAction: (cat, pts) => `Score ${cat} (${pts} pts)`,
      evPrefix: (val) => `EV ${val}`,
      reviewAria: 'Post-move Review',
      dismissReviewAria: 'Dismiss review',
      optimal: 'Optimal',
      minorLoss: 'Minor Loss',
      mistake: 'Mistake',
      bestPrefix: (label) => `Best: ${label}`,
    },
    confirm: {
      cancel: 'Cancel',
      zeroTitle: 'Confirm 0 Points',
      zeroMessage: (label) => `Score 0 points for ${label}?`,
      zeroConfirm: 'Confirm 0',
      newMatchTitle: 'Start New Match',
      newGameTitle: 'Start New Game',
      newMatchMsg: 'Discard current match progress and start a new match?',
      newGameMsg: 'Discard current game progress and start a new game?',
      newMatchConfirm: 'New Match',
      newGameConfirm: 'New Game',
      diffTitle: 'Change AI Difficulty',
      diffMsg: (label) =>
        `Discard current match and start a new ${label} match?`,
      diffConfirm: 'Switch',
    },
    gameOver: {
      soloAria: 'Game Over Summary',
      soloTitle: 'Game Over',
      newBest: 'New Best!',
      finalScore: 'FINAL SCORE',
      playAgain: 'Play Again',
      inspectBoard: 'Inspect Board',
      undoLast: 'Undo Last Score',
      matchAria: 'Match Over Summary',
      win: 'You Win!',
      loss: 'AI Wins',
      draw: 'Draw Game',
      newMatch: 'New Match',
    },
    history: {
      soloTitle: 'Solo History',
      soloSubtitle: 'Last 10 completed games',
      closeAria: 'Close history',
      personalBest: 'PERSONAL BEST',
      soloEmptyTitle: 'No games yet',
      soloEmptyText: 'Finish a 12-round solo game to record your score here.',
      matchTitle: 'Match History',
      matchSubtitle: 'Last 10 Vs. AI matches',
      closeMatchAria: 'Close match history',
      recordAria: 'Lifetime Record',
      wins: 'WINS',
      losses: 'LOSSES',
      draws: 'DRAWS',
      matchEmptyTitle: 'No matches yet',
      matchEmptyText: 'Finish a 12-round Vs. AI match to record results here.',
      winShort: 'W',
      lossShort: 'L',
      drawShort: 'D',
      categoryCol: 'Category',
      youCol: 'You',
      aiCol: 'AI',
    },
  },
  'zh-TW': {
    appTitle: '追擊者 Chaser — 策略骰子遊戲',
    dateLocale: 'zh-TW',
    categories: {
      chase_off: {
        label: '五同花',
        subLabel: '5同 · 50',
        ruleSummary: '5 顆同點 · 50 分',
      },
      straight: {
        label: '順子',
        subLabel: '1-2-3-4-5 · 40',
        ruleSummary: '1-2-3-4-5 · 40 分',
      },
      even_straight: {
        label: '偶順',
        subLabel: '2-3-4-5-6 · 30',
        ruleSummary: '2-3-4-5-6 · 30 分',
      },
      four_dice: {
        label: '四同',
        subLabel: '4+同 · 總和',
        ruleSummary: '4 顆以上同點 · 五骰總和',
      },
      full_house: {
        label: '福爾蒙斯',
        subLabel: '3+2/5 · 總和',
        ruleSummary: '3+2 或 5 顆同點 · 五骰總和',
      },
      choice: {
        label: '兩對',
        subLabel: '至少2對 · 總和',
        ruleSummary: '至少兩對 · 五骰總和',
      },
      six_beans: {
        label: '6 豆',
        subLabel: '6點總和',
        ruleSummary: '6 點總和 · 0–30 分',
      },
      five_beans: {
        label: '5 豆',
        subLabel: '5點總和',
        ruleSummary: '5 點總和 · 0–25 分',
      },
      four_beans: {
        label: '4 豆',
        subLabel: '4點總和',
        ruleSummary: '4 點總和 · 0–20 分',
      },
      three_beans: {
        label: '3 豆',
        subLabel: '3點總和',
        ruleSummary: '3 點總和 · 0–15 分',
      },
      two_beans: {
        label: '2 豆',
        subLabel: '2點總和',
        ruleSummary: '2 點總和 · 0–10 分',
      },
      aces: {
        label: '1 豆',
        subLabel: '1點總和',
        ruleSummary: '1 點總和 · 0–5 分',
      },
    },
    landing: {
      subtitle: '12 回合策略骰子遊戲 · 精確期望值教練 × 雙難度 AI',
      soloTitle: '單人模式',
      soloDesc: '挑戰 315 分理論上限，支援撤回上一步與即時策略教練。',
      vsAiTitle: '對戰 AI',
      vsAiDesc: '隨機先手 12 回合輪流對決（標準 ~145／大師 ~175）。',
      start: '開始',
      best: (score) => `最佳：${score}`,
      inProgress: (round) => `進行中 · R${round}/12`,
      record: (w, l, d) => `${w}勝 · ${l}敗 · ${d}平`,
      quickRules: '快速規則',
      rulesLine1: '12 回合、每回合最多擲 3 次，最高分 315 分。',
      rulesLine2Before: '與快艇骰子不同：',
      rulesLine2NoUpper: '無上區獎勵',
      rulesLine2Middle: '、',
      rulesLine2NoThree: '無三條',
      rulesLine3Before: '',
      rulesLine3Choice: '兩對',
      rulesLine3Middle: ' 必須至少 ',
      rulesLine3TwoPairs: '2 組對子',
      rulesLine3After: '（計算五骰總和）。',
      rulesLine4Straight: '順子 (1-2-3-4-5) = 40',
      rulesLine4Even: '偶順 (2-3-4-5-6) = 30',
      rulesLine4Chase: '五同花 (5 顆同點) = 50',
      toggleLangAria: '切換語言為英文',
    },
    topBar: {
      home: '首頁',
      rules: '規則',
      coach: '策略教練',
      history: '紀錄',
      settings: '設定',
      roundAria: (label) => `第 ${label} 回合`,
      yourTurn: '你的回合',
      aiTurn: 'AI 回合',
      over: '已結束',
      controlsAria: '遊戲選單',
    },
    scoreStrip: {
      score: '總分',
      best: '最佳',
      finalScore: '最終總分',
      rollToStart: '先擲骰開始',
      tapGoldCell: '點琥珀格計分',
      you: '你',
      ai: 'AI',
      tie: '平手',
      std: '標準',
      mst: '大師',
      soloAria: '分數摘要',
      matchAria: '對戰記分條',
    },
    ticker: {
      matchWin: '對戰結束 · 你贏了！',
      matchLoss: '對戰結束 · AI 獲勝',
      matchDraw: '對戰結束 · 平手',
      coinAiFirst: '擲幣決定：AI 先手',
      coinYouFirst: '擲幣決定：你先手',
      aiThinking: 'AI 思考中⋯',
      yourRoll: '你的回合 · 請先擲骰',
      yourPick: '你的回合 · 可鎖定骰子或計分',
      aiRolled: (dice) => `AI 擲出 [${dice}]`,
      aiLocked: (vals) => `AI 鎖定 [${vals}]`,
      aiRerollingAll: 'AI 準備全重擲',
      aiKeptReroll: (kept, dice) => `AI 保留 [${kept}] → [${dice}]`,
      aiRerolledAll: (dice) => `AI 全重擲 → [${dice}]`,
      aiScored: (cat, score) => `AI 填入 ${cat} (${score})`,
    },
    scorecard: {
      soloAria: '計分表',
      matchAria: '對戰計分表',
      specials: '特殊組',
      beans: '點數組',
      pts: '分數',
      you: '你',
      ai: 'AI',
      scoreZeroAria: (label) => `將 ${label} 填入 0 分（需確認）`,
      scorePtsAria: (label, pts) => `將 ${label} 填入 ${pts} 分`,
      committedAria: (label, pts) => `${label}：${pts} 分`,
      emptyAria: (label) => `${label}：尚未填寫`,
      latest: '最新',
    },
    dice: {
      trayAria: '骰子盤',
      groupAria: '5 顆骰子',
      heldBadge: '鎖定',
      keepBadge: '建議 ▼',
      hintUnrolled: '點擊擲骰開始本回合',
      hintTapToHold: '點骰子可鎖定保留',
      hintHeldCount: (n) => `已鎖定 ${n} 顆 · 再點可取消`,
      hintPickScore: '擲骰次數已滿 · 請選擇計分格',
      hintAiTurn: 'AI 回合進行中⋯',
      rollLeft: (left) => `擲骰 · 剩 ${left} 次`,
      pickScore: '請選擇計分格',
      unlockDie: '請先解鎖骰子',
      aiTurnBtn: 'AI 回合⋯',
      playAgain: '再玩一局',
      newMatch: '新對戰',
      undo: '撤回',
      skip: '略過',
      undoTitleActive: '撤回上一次計分 (Z)',
      undoTitleDisabled: '目前無法撤回',
      skipTitleActive: '直接完成 AI 回合',
      skipTitleDisabled: '僅於 AI 回合可用',
      dieUnrolledAria: (num) => `骰子 ${num}，尚未擲出`,
      dieRolledAria: (num, val, held, suggested) =>
        `骰子 ${num}，點數 ${val}，${held ? '已鎖定' : '未鎖定'}${suggested ? '，教練建議保留' : ''}`,
    },
    rulesModal: {
      title: '計分規則',
      closeAria: '關閉規則',
      calloutTitle: 'Chaser 關鍵規則提醒',
      bullet1: '12 回合、每回合最多擲 3 次，上限 315 分。',
      bullet2: '無上區獎勵，也沒有「三條」項目。',
      bullet3: '「兩對」必須至少 2 組對子（五骰總和）。',
      bullet4: '順子 (1–5) = 40 分；偶順 (2–6) = 30 分。',
      specials: '特殊組',
      beans: '點數組',
    },
    settings: {
      title: '桌面設定',
      closeAria: '關閉設定',
      mode: '模式',
      solo: '單人',
      vsAi: '對戰 AI',
      aiDifficulty: 'AI 難度',
      standard: '標準',
      master: '大師',
      aiSpeed: 'AI 速度',
      speedFast: '快速 (150ms)',
      speedNormal: '正常 (550ms)',
      language: '語言',
      newMatch: '開始新對戰',
      newGame: '開始新局',
    },
    coach: {
      title: '策略教練',
      advisory: '僅供參考',
      closeAria: '關閉教練',
      postMoveReview: '行動後覆盤',
      on: '開',
      off: '關',
      aiPaused: 'AI 回合進行中，教練已暫停。',
      gameOver: (score) => `本局結束，最終總分 ${score} 分。`,
      remainingEv: '剩餘期望值',
      projectedFinal: '預估最終總分',
      optimalProjected: '最佳預估總分',
      top3Aria: '前三名建議',
      tip: '點擊「保留」建議，可在骰子上方標記青綠色「建議 ▼」。',
      rerollAll: '全重擲（5 顆）',
      keepReroll: (kept, count) => `保留 [${kept}]，重擲 ${count} 顆`,
      scoreAction: (cat, pts) => `填入「${cat}」(${pts} 分)`,
      evPrefix: (val) => `預期 ${val}`,
      reviewAria: '行動後覆盤',
      dismissReviewAria: '關閉覆盤提示',
      optimal: '最優決策',
      minorLoss: '小幅損耗',
      mistake: '關鍵失誤',
      bestPrefix: (label) => `最佳：${label}`,
    },
    confirm: {
      cancel: '取消',
      zeroTitle: '確認填入 0 分',
      zeroMessage: (label) => `確定將「${label}」填入 0 分？`,
      zeroConfirm: '確認填 0',
      newMatchTitle: '開始新對戰',
      newGameTitle: '開始新局',
      newMatchMsg: '目前對戰尚有進度，確定要放棄並開始新對戰嗎？',
      newGameMsg: '目前對局尚有進度，確定要放棄並開始新的一局嗎？',
      newMatchConfirm: '開新對戰',
      newGameConfirm: '開新局',
      diffTitle: '切換 AI 難度',
      diffMsg: (label) => `確定放棄目前進度，切換為「${label}」難度重新開始嗎？`,
      diffConfirm: '切換並重開',
    },
    gameOver: {
      soloAria: '本局結算',
      soloTitle: '本局結束',
      newBest: '新紀錄！',
      finalScore: '最終總分',
      playAgain: '再玩一局',
      inspectBoard: '查看盤面',
      undoLast: '撤回最後填格',
      matchAria: '對戰結算',
      win: '你贏了！',
      loss: 'AI 獲勝',
      draw: '平手',
      newMatch: '新對戰',
    },
    history: {
      soloTitle: '單人紀錄',
      soloSubtitle: '保留最近 10 局完賽成績',
      closeAria: '關閉紀錄',
      personalBest: '歷史最佳',
      soloEmptyTitle: '尚無完賽紀錄',
      soloEmptyText: '完成一局 12 回合遊戲後會自動記錄於此。',
      matchTitle: '對戰紀錄',
      matchSubtitle: '保留最近 10 場對戰明細',
      closeMatchAria: '關閉對戰紀錄',
      recordAria: '累計戰績',
      wins: '勝',
      losses: '敗',
      draws: '平',
      matchEmptyTitle: '尚無對戰紀錄',
      matchEmptyText: '完成一場 12 回合 AI 對戰後會自動記錄於此。',
      winShort: '勝',
      lossShort: '敗',
      drawShort: '平',
      categoryCol: '項目',
      youCol: '你',
      aiCol: 'AI',
    },
  },
};
