export type Lang = 'zh' | 'en';

export interface Translations {
  titleZh: string;
  tagline: string;
  introSound: string;
  introSoundOn: string;
  skipIntro: string;
  introLine1: string;
  introLine2: string;
  introLine3: string;
  countdownLead: string;
  countdownChristmas: string;
  unitDays: string;
  unitHours: string;
  unitMinutes: string;
  unitSeconds: string;
  timezoneLabel: string;
  timezoneSimLabel: string;
  hintDefault: string;
  hintMobile: string;
  tipAudio: string;
  tipWish: string;
  tipCard: string;
  tipFullscreen: string;
  tipLang: string;
  tipAbout: string;
  finaleSub: string;
  replayFinale: string;
  wishKicker: string;
  wishTitle: string;
  wishDesc: string;
  wishInputLabel: string;
  wishPlaceholder: string;
  wishAuthorLabel: string;
  wishAuthorPlaceholder: string;
  wishPrivacy: string;
  wishSubmit: string;
  wishSavedList: string;
  wishEmptyAuthor: string;
  wishDelete: string;
  wishPlaqueKicker: string;
  wishAddedToast: string;
  giftPlaqueKicker: string;
  snowmanPlaqueKicker: string;
  cardKicker: string;
  cardTitle: string;
  cardMsgLabel: string;
  cardMsgPlaceholder: string;
  cardFromLabel: string;
  cardFromPlaceholder: string;
  cardRecapture: string;
  cardDownload: string;
  cardDefaultMsg: string;
  cardDefaultFrom: string;
  cardSavedToast: string;
  aboutTitle: string;
  aboutIntro: string;
  aboutGrowthTitle: string;
  aboutSecretsTitle: string;
  qualityLabel: string;
  qLow: string;
  qMed: string;
  qHigh: string;
  replayIntro: string;
  aboutCredits: string;
  whisperGalaxyOn: string;
  whisperGalaxyOff: string;
  whisperMeteor: string;
  whisperAurora: string;
  whisperStardust: string;
  whisperSnowman: string;
  whisperGift: string;
  whisperAudioOn: string;
  whisperAudioOff: string;
  whisperOrnamentStreak: string;
  secrets: string[];
  giftBlessings: string[];
  snowmanNotes: string[];
}

export const DICTIONARY: Record<Lang, Translations> = {
  zh: {
    titleZh: '等待圣诞',
    tagline: '每一天，都离奇迹更近一点。',
    introSound: '开启冬夜声音',
    introSoundOn: '声音已开启',
    skipIntro: '跳过序幕',
    introLine1: '冬夜寂静，一颗星光正在苏醒',
    introLine2: '星尘汇聚成树，温暖照亮雪原',
    introLine3: '每一天，都离奇迹更近一点',
    countdownLead: '距离圣诞节还有',
    countdownChristmas: '奇迹已至 · 圣诞快乐',
    unitDays: '天',
    unitHours: '小时',
    unitMinutes: '分钟',
    unitSeconds: '秒',
    timezoneLabel: '北京时间 (UTC+8)',
    timezoneSimLabel: '调试模拟时间 (北京时间)',
    hintDefault: '拖动旋转圣诞树 · 双击树体释放星尘 · 点击星辰与挂饰探索彩蛋',
    hintMobile: '滑动旋转 · 双击释放星尘 · 轻触星星与挂饰探索彩蛋',
    tipAudio: '冬夜音乐与音效',
    tipWish: '挂上圣诞愿望',
    tipCard: '生成圣诞贺卡',
    tipFullscreen: '全屏沉浸',
    tipLang: '切换英文',
    tipAbout: '关于与画质',
    finaleSub: '愿所有美好的期待，都能如约而至。',
    replayFinale: '重温奇迹演出',
    wishKicker: 'CHRISTMAS WISH',
    wishTitle: '写下你的圣诞愿望',
    wishDesc: '愿望将化作一枚发光的水晶星愿挂饰，缓缓飞上圣诞树枝头。',
    wishInputLabel: '愿望内容',
    wishPlaceholder: '愿冬夜温柔，愿所爱之人平安喜乐……',
    wishAuthorLabel: '署名（可选）',
    wishAuthorPlaceholder: '冬夜旅人',
    wishPrivacy: '注：愿望仅保存在当前浏览器的本地存储（LocalStorage）中，不会上传至任何服务器，也不包含伪造的他人愿望。',
    wishSubmit: '点亮并挂上树枝',
    wishSavedList: '枝头上已悬挂的愿望',
    wishEmptyAuthor: '冬夜旅人',
    wishDelete: '取下这枚愿望',
    wishPlaqueKicker: '枝头星愿',
    wishAddedToast: '星愿已化作光尘，稳稳挂上枝头',
    giftPlaqueKicker: '冬夜礼盒',
    snowmanPlaqueKicker: '雪原小秘密',
    cardKicker: 'GREETING CARD',
    cardTitle: '制作专属圣诞贺卡',
    cardMsgLabel: '节日祝福',
    cardMsgPlaceholder: '愿冬夜的星光与温暖，照亮你前行的每一程。',
    cardFromLabel: '落款',
    cardFromPlaceholder: '你的名字',
    cardRecapture: '重新定格当前视角',
    cardDownload: '保存高清贺卡',
    cardDefaultMsg: '愿冬夜的星光与温暖，照亮你前行的每一程。',
    cardDefaultFrom: 'Until Christmas',
    cardSavedToast: '圣诞贺卡已保存至本地',
    aboutTitle: '关于《等待圣诞》',
    aboutIntro:
      '《Until Christmas · 等待圣诞》是一件基于实时3D渲染与自定义GLSL着色器的冬夜数字艺术作品。随着北京时间一步步接近12月25日，这棵树每天都会生长出新的灯火、挂饰与星尘。',
    aboutGrowthTitle: '每日成长轨迹',
    aboutSecretsTitle: '隐藏的冬夜彩蛋',
    qualityLabel: '渲染画质',
    qLow: '流畅',
    qMed: '均衡',
    qHigh: '电影',
    replayIntro: '重播开场序幕',
    aboutCredits: 'Three.js · GLSL · GSAP · 原创 Web Audio 合成',
    whisperGalaxyOn: '银河模式已开启 — 星海环绕着冬夜之树',
    whisperGalaxyOff: '星河渐隐，重返静谧雪原',
    whisperMeteor: '流星雨划破冬夜，许一个心愿吧',
    whisperAurora: '北极光降临，圣诞树随之奏响光影交响',
    whisperStardust: '金色星尘自松枝间苏醒飞扬',
    whisperSnowman: '你发现了雪原边缘的小雪人！他向你举起了灯笼',
    whisperGift: '你拆开了一份藏在松枝下的冬夜礼物',
    whisperAudioOn: '冬夜音乐与星光音效已开启',
    whisperAudioOff: '声音已静音',
    whisperOrnamentStreak: '再轻触几枚装饰球，冬夜或许会有惊喜……',
    secrets: [
      '点击树顶星辰 — 切换「银河模式」',
      '连续轻触 5 枚装饰球 — 唤醒冬夜流星雨',
      '点击树下的迷你礼盒 — 拆开限定冬夜祝福',
      '旋转视角寻找雪地里的小雪人 — 触发雪人起舞',
      '双击夜空（或按 A 键）— 召唤极光与灯光交响',
      '双击树体 — 从指尖释放金色星尘漩涡'
    ],
    giftBlessings: [
      '愿你在最寒冷的夜里，依然握有滚烫的期待与温柔的灯火。',
      '愿所有慢半拍的好运，都在今年冬天如雪花般轻轻落满肩头。',
      '愿每一个默默坚持的日子，最终都能听见奇迹敲门的声音。',
      '愿所念皆有回响，所行皆有星光照耀，岁末安暖，新年可期。',
      '不必追赶时间，最美的礼物早已在奔赴你的路上。',
      '愿这一年所有的遗憾，都成为来年惊喜悄然生长的伏笔。'
    ],
    snowmanNotes: [
      '“我在这里守了整整一个冬天，只为等圣诞树的星光照亮你的眼睛。”',
      '“嘘，下雪的时候仔细听，松针上落下的是星星的回声。”',
      '“我的红围巾借你一点暖意，别忘了去树顶看看银河哦！”'
    ]
  },
  en: {
    titleZh: '等待圣诞',
    tagline: 'Every day, a little closer to magic.',
    introSound: 'Enable Winter Audio',
    introSoundOn: 'Audio Enabled',
    skipIntro: 'Skip Intro',
    introLine1: 'In the silent winter night, a single gold spark awakens',
    introLine2: 'Stardust gathers into evergreen, warming the snowfield',
    introLine3: 'Every day, a little closer to magic',
    countdownLead: 'TIME UNTIL CHRISTMAS',
    countdownChristmas: 'THE MIRACLE IS HERE · MERRY CHRISTMAS',
    unitDays: 'DAYS',
    unitHours: 'HRS',
    unitMinutes: 'MIN',
    unitSeconds: 'SEC',
    timezoneLabel: 'Beijing Time (UTC+8)',
    timezoneSimLabel: 'Simulated Beijing Time (Debug)',
    hintDefault: 'Drag to orbit · Double-click tree for stardust · Click star, baubles & gifts',
    hintMobile: 'Drag to orbit · Double-tap for stardust · Tap star & ornaments',
    tipAudio: 'Music & Sound',
    tipWish: 'Hang a Wish',
    tipCard: 'Greeting Card',
    tipFullscreen: 'Fullscreen',
    tipLang: 'Switch to Chinese',
    tipAbout: 'About & Quality',
    finaleSub: 'May every cherished wish arrive right on time.',
    replayFinale: 'Replay Christmas Finale',
    wishKicker: 'CHRISTMAS WISH',
    wishTitle: 'Hang a Starlight Wish',
    wishDesc: 'Your wish transforms into a luminous crystal ornament and drifts onto a bough.',
    wishInputLabel: 'Your Wish',
    wishPlaceholder: 'May this winter be gentle and bright for everyone I love...',
    wishAuthorLabel: 'Signature (Optional)',
    wishAuthorPlaceholder: 'Winter Wanderer',
    wishPrivacy:
      'Note: Wishes are saved strictly in your local browser (LocalStorage). Nothing is uploaded, and no fake wishes are shown.',
    wishSubmit: 'Illuminate & Hang',
    wishSavedList: 'Wishes Glowing on the Tree',
    wishEmptyAuthor: 'Winter Wanderer',
    wishDelete: 'Remove this wish',
    wishPlaqueKicker: 'STARLIGHT WISH',
    wishAddedToast: 'Your wish drifted into starlight and settled on the boughs',
    giftPlaqueKicker: 'WINTER KEEPSAKE',
    snowmanPlaqueKicker: 'SNOWFIELD SECRET',
    cardKicker: 'GREETING CARD',
    cardTitle: 'Create Your Christmas Card',
    cardMsgLabel: 'Blessing Message',
    cardMsgPlaceholder: 'May winter starlight and warmth guide every step ahead.',
    cardFromLabel: 'From',
    cardFromPlaceholder: 'Your name',
    cardRecapture: 'Recapture Current View',
    cardDownload: 'Save High-Res Card',
    cardDefaultMsg: 'May winter starlight and warmth guide every step ahead.',
    cardDefaultFrom: 'Until Christmas',
    cardSavedToast: 'Christmas card saved locally',
    aboutTitle: 'About Until Christmas',
    aboutIntro:
      'Until Christmas is a real-time 3D winter digital artwork powered by Three.js and custom GLSL shaders. As Beijing time draws closer to December 25, the tree quietly grows richer in lights, ornaments, and magic each day.',
    aboutGrowthTitle: 'Daily Growth Chapters',
    aboutSecretsTitle: 'Hidden Winter Easter Eggs',
    qualityLabel: 'Render Quality',
    qLow: 'Smooth',
    qMed: 'Balanced',
    qHigh: 'Cinema',
    replayIntro: 'Replay Opening',
    aboutCredits: 'Three.js · GLSL · GSAP · Original Web Audio Synthesis',
    whisperGalaxyOn: 'Galaxy Mode — The Milky Way embraces the winter tree',
    whisperGalaxyOff: 'The cosmos softens back into midnight snow',
    whisperMeteor: 'A meteor shower streaks across the winter sky — make a wish',
    whisperAurora: 'Aurora Borealis unfurls in a luminous symphony with the tree',
    whisperStardust: 'Golden stardust awakens from the frosted boughs',
    whisperSnowman: 'You found the hidden snowman! He raises his lantern to greet you',
    whisperGift: 'You unwrapped a festive blessing hidden beneath the pines',
    whisperAudioOn: 'Winter soundtrack & chimes enabled',
    whisperAudioOff: 'Audio muted',
    whisperOrnamentStreak: 'Keep tapping baubles — the night sky is listening...',
    secrets: [
      'Click the crown star — Toggle Galaxy Mode',
      'Tap 5 baubles in sequence — Summon a Meteor Shower',
      'Click a gift box under the tree — Unwrap a winter blessing',
      'Orbit around to spot the hidden Snowman — Watch him dance',
      'Double-click the night sky (or press A) — Trigger Aurora Symphony',
      'Double-click the tree — Release a golden stardust spiral'
    ],
    giftBlessings: [
      'May you always hold warm wonder and gentle light even on the coldest night.',
      'May every quiet hope you carried this year arrive softly like fresh winter snow.',
      'May the days you waited patiently end with magic knocking at your door.',
      'Wishing you starlit paths, warm hearths, and peace through the turning year.',
      'No need to hurry — the loveliest gifts are already on their way to you.',
      'May every unfinished chapter of this year bloom into unexpected joy ahead.'
    ],
    snowmanNotes: [
      '"I have kept watch over this snowfield all winter, waiting for the tree to light up your eyes."',
      '"Listen closely when it snows — each flake carries a tiny echo of starlight."',
      '"Take a little warmth from my crimson scarf, and do not forget to touch the star atop the tree!"'
    ]
  }
};

export class I18n {
  private lang: Lang = 'zh';
  private listeners: Set<(lang: Lang) => void> = new Set();

  constructor() {
    const saved = localStorage.getItem('until-christmas-lang');
    if (saved === 'en' || saved === 'zh') {
      this.lang = saved;
    }
  }

  get current(): Lang {
    return this.lang;
  }

  get t(): Translations {
    return DICTIONARY[this.lang];
  }

  setLang(lang: Lang): void {
    if (this.lang === lang) return;
    this.lang = lang;
    localStorage.setItem('until-christmas-lang', lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    this.applyDom();
    this.listeners.forEach((cb) => cb(lang));
  }

  toggle(): Lang {
    this.setLang(this.lang === 'zh' ? 'en' : 'zh');
    return this.lang;
  }

  onChange(cb: (lang: Lang) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  applyDom(): void {
    const dict = this.t;
    document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n as keyof Translations;
      const val = dict[key];
      if (typeof val === 'string') {
        el.textContent = val;
      }
    });
    document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-placeholder-i18n]').forEach((el) => {
      const key = el.dataset.placeholderI18n as keyof Translations;
      const val = dict[key];
      if (typeof val === 'string') {
        el.placeholder = val;
      }
    });
    document.querySelectorAll<HTMLElement>('[data-tooltip-i18n]').forEach((el) => {
      const key = el.dataset.tooltipI18n as keyof Translations;
      const val = dict[key];
      if (typeof val === 'string') {
        el.setAttribute('data-tooltip', val);
        el.setAttribute('title', val);
      }
    });
    const langLabel = document.getElementById('lang-label');
    if (langLabel) {
      langLabel.textContent = this.lang === 'zh' ? 'EN' : '中';
    }
  }
}
