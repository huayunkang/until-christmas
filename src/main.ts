import './styles/main.css';
import { I18n } from './core/i18n';
import { TimeEngine, type CountdownSnapshot } from './core/timeEngine';
import { computeDailyGrowth, GROWTH_STAGES, getStageLabel, type DailyGrowthState } from './core/growthSystem';
import { detectInitialQuality, isWebGLAvailable, type QualityTier } from './core/quality';
import { WishStore } from './features/wishStore';
import { renderGreetingCard, downloadGreetingCard } from './features/greetingCard';
import { AudioEngine } from './audio/AudioEngine';
import { WinterScene } from './scene/WinterScene';
import { WebGLFallback } from './scene/WebGLFallback';

const VISITED_KEY = 'until-christmas-visited-v1';

class UntilChristmasApp {
  private i18n = new I18n();
  private timeEngine = new TimeEngine();
  private wishStore = new WishStore();
  private audio = new AudioEngine();

  private scene: WinterScene | null = null;
  private fallback: WebGLFallback | null = null;

  private currentQuality: QualityTier = detectInitialQuality();
  private currentGrowth: DailyGrowthState;
  private lastDateSeedKey = '';
  private lastCountdown: CountdownSnapshot;
  private finaleTriggeredForDay = false;
  private introFinished = false;
  private snowmanNoteIdx = 0;

  private whisperTimer: number | null = null;
  private countdownTimer: number | null = null;
  private latestSnapshotCanvas: HTMLCanvasElement | null = null;

  // Cached DOM references
  private elIntroOverlay = document.getElementById('intro-overlay')!;
  private elIntroCaption = document.getElementById('intro-caption')!;
  private elHudHeader = document.getElementById('hud-header')!;
  private elHudFooter = document.getElementById('hud-footer')!;
  private elStageBadge = document.getElementById('stage-badge')!;
  private elDateDisplay = document.getElementById('bj-date-display')!;
  private elTimezoneLabel = document.getElementById('timezone-label')!;
  private elCountdownLead = document.querySelector('.countdown-lead') as HTMLElement;
  private elWhisperToast = document.getElementById('whisper-toast')!;
  private elFinaleOverlay = document.getElementById('finale-overlay')!;
  private elDebugPanel = document.getElementById('debug-panel')!;
  private elDebugStats = document.getElementById('debug-stats')!;

  private btnAudio = document.getElementById('btn-audio')!;
  private btnIntroSound = document.getElementById('btn-intro-sound')!;
  private btnFullscreen = document.getElementById('btn-fullscreen')!;

  private prevDigits = { days: '', hours: '', minutes: '', seconds: '' };

  constructor() {
    this.lastCountdown = this.timeEngine.getSnapshot();
    this.currentGrowth = computeDailyGrowth(this.lastCountdown.beijing);
    this.lastDateSeedKey = this.lastCountdown.beijing.dateSeedKey;

    this.i18n.applyDom();
    this.updateMobileHint();
    this.initScene();
    this.bindUI();
    this.syncStageAndDateUI();
    this.updateCountdownUI(true);
    this.startClockLoop();
    this.checkDebugUrlParam();

    // Begin cinema opening (shortened gracefully on repeat visits)
    const hasVisited = localStorage.getItem(VISITED_KEY) === '1';
    localStorage.setItem(VISITED_KEY, '1');

    if (this.scene) {
      this.scene.loadSavedWishes(this.wishStore.getAll());
      this.scene.playOpening(hasVisited);
    } else {
      this.onIntroComplete();
    }
  }

  private initScene(): void {
    const container = document.getElementById('canvas-container')!;
    if (!isWebGLAvailable()) {
      this.fallback = new WebGLFallback(container);
      return;
    }

    try {
      this.scene = new WinterScene(container, this.currentQuality, this.currentGrowth, {
        onIntroCaption: (stage) => this.showIntroCaption(stage),
        onIntroComplete: () => this.onIntroComplete(),
        onStarClick: (galaxyActive) => {
          this.audio.setGalaxyMode(galaxyActive);
          this.audio.playStarIgnite();
          this.showWhisper(galaxyActive ? this.i18n.t.whisperGalaxyOn : this.i18n.t.whisperGalaxyOff);
        },
        onBaubleClick: (streak, triggeredMeteor) => {
          this.audio.playOrnamentTap(streak);
          if (triggeredMeteor) {
            this.audio.playMeteor();
            this.showWhisper(this.i18n.t.whisperMeteor);
          } else if (streak === 3) {
            this.showWhisper(this.i18n.t.whisperOrnamentStreak);
          }
        },
        onSnowflakeClick: () => {
          this.audio.playBellChime();
        },
        onGiftOpen: (blessingIndex) => {
          this.audio.playGiftOpen();
          const blessings = this.i18n.t.giftBlessings;
          const text = blessings[blessingIndex % blessings.length];
          this.showWhisper(this.i18n.t.whisperGift);
          window.setTimeout(() => {
            this.openPlaque(this.i18n.t.giftPlaqueKicker, text, this.lastCountdown.beijing.formattedDate);
          }, 420);
        },
        onSnowmanClick: () => {
          this.audio.playSnowmanDance();
          this.showWhisper(this.i18n.t.whisperSnowman);
          const notes = this.i18n.t.snowmanNotes;
          const note = notes[this.snowmanNoteIdx % notes.length];
          this.snowmanNoteIdx++;
          window.setTimeout(() => {
            this.openPlaque(this.i18n.t.snowmanPlaqueKicker, note, 'Until Christmas');
          }, 680);
        },
        onAuroraToggle: (active) => {
          if (active) {
            this.audio.playAurora();
            this.showWhisper(this.i18n.t.whisperAurora);
          }
        },
        onTreeDoubleClick: () => {
          this.audio.playBellChime();
          this.showWhisper(this.i18n.t.whisperStardust);
        },
        onWishClick: (wishId) => {
          this.audio.playBellChime();
          const wish = this.wishStore.getAll().find((w) => w.id === wishId);
          if (!wish) return;
          const author = wish.author || this.i18n.t.wishEmptyAuthor;
          this.openPlaque(
            this.i18n.t.wishPlaqueKicker,
            `“${wish.text}”`,
            `${author} · ${wish.createdAt}`,
            wish.id
          );
        },
        onFinaleTitleShow: () => {
          this.elFinaleOverlay.classList.add('is-visible');
          this.elFinaleOverlay.setAttribute('aria-hidden', 'false');
        },
        onFinaleAudioCue: (cue) => {
          switch (cue) {
            case 'hush':
              this.audio.setHush(true);
              break;
            case 'ignite':
              this.audio.setHush(false);
              this.audio.playStarIgnite();
              break;
            case 'aurora':
              this.audio.playAurora();
              break;
            case 'bells':
              this.audio.playChristmasBells();
              break;
            case 'firework':
              this.audio.playFireworkPop();
              break;
            case 'meteor':
              this.audio.playMeteor();
              break;
            case 'end':
              this.audio.setHush(false);
              break;
          }
        },
        onIntroAudioCue: (cue) => {
          if (cue === 'gather') this.audio.playStarGather();
          else if (cue === 'ignite') this.audio.playStarIgnite();
        },
        onFpsUpdate: (fps) => {
          this.elDebugStats.textContent = `FPS: ${fps} | Tier: ${this.currentQuality.toUpperCase()} | Stage: ${this.currentGrowth.stage.id}`;
        }
      });
    } catch {
      this.fallback = new WebGLFallback(container);
    }
  }

  private showIntroCaption(stage: 0 | 1 | 2 | 3): void {
    if (stage === 0) {
      this.elIntroCaption.classList.remove('is-visible');
      return;
    }
    const text =
      stage === 1 ? this.i18n.t.introLine1 : stage === 2 ? this.i18n.t.introLine2 : this.i18n.t.introLine3;
    this.elIntroCaption.classList.remove('is-visible');
    window.setTimeout(() => {
      this.elIntroCaption.textContent = text;
      this.elIntroCaption.classList.add('is-visible');
    }, 120);
  }

  private onIntroComplete(): void {
    this.introFinished = true;
    this.elIntroOverlay.classList.add('is-hidden');
    this.elHudHeader.classList.remove('hud-hidden');
    this.elHudFooter.classList.remove('hud-hidden');

    // If visitor opens the site on Christmas Day (Dec 25), let them enjoy the full Christmas Finale!
    if (this.lastCountdown.isChristmasDay && !this.finaleTriggeredForDay) {
      this.triggerChristmasFinale();
    }
  }

  private triggerChristmasFinale(): void {
    this.finaleTriggeredForDay = true;
    this.elFinaleOverlay.classList.remove('is-visible');
    this.elFinaleOverlay.setAttribute('aria-hidden', 'true');
    if (this.scene) {
      this.scene.playFinale();
    } else {
      this.elFinaleOverlay.classList.add('is-visible');
      this.elFinaleOverlay.setAttribute('aria-hidden', 'false');
    }
  }

  // ==================== CLOCK & COUNTDOWN ====================

  private startClockLoop(): void {
    const tick = () => {
      this.updateCountdownUI(false);
    };
    this.countdownTimer = window.setInterval(tick, 250);

    // Recalibrate immediately when returning from background tab or window focus
    document.addEventListener('visibilitychange', () => {
      const hidden = document.hidden;
      this.scene?.setPaused(hidden);
      this.audio.setSuspended(hidden);
      if (!hidden) {
        this.updateCountdownUI(false);
      }
    });
    window.addEventListener('focus', () => this.updateCountdownUI(false));
  }

  private updateCountdownUI(forceAll: boolean): void {
    const snap = this.timeEngine.getSnapshot();
    const wasChristmas = this.lastCountdown.isChristmasDay;
    this.lastCountdown = snap;

    // Update daily growth automatically if date changed (or debug date switched)
    if (snap.beijing.dateSeedKey !== this.lastDateSeedKey) {
      this.lastDateSeedKey = snap.beijing.dateSeedKey;
      this.currentGrowth = computeDailyGrowth(snap.beijing);
      this.scene?.applyGrowthState(this.currentGrowth);
      this.syncStageAndDateUI();
      if (!snap.isChristmasDay) {
        this.finaleTriggeredForDay = false;
        this.elFinaleOverlay.classList.remove('is-visible');
        this.elFinaleOverlay.setAttribute('aria-hidden', 'true');
      }
    }

    // Trigger Finale the exact moment countdown reaches zero on Dec 25!
    if (snap.isChristmasDay && !wasChristmas && this.introFinished && !this.finaleTriggeredForDay) {
      this.triggerChristmasFinale();
    }

    this.elCountdownLead.textContent = snap.isChristmasDay
      ? this.i18n.t.countdownChristmas
      : this.i18n.t.countdownLead;

    this.elTimezoneLabel.textContent = snap.isSimulated
      ? this.i18n.t.timezoneSimLabel
      : this.i18n.t.timezoneLabel;

    const dStr = String(snap.days).padStart(2, '0');
    const hStr = String(snap.hours).padStart(2, '0');
    const mStr = String(snap.minutes).padStart(2, '0');
    const sStr = String(snap.seconds).padStart(2, '0');

    this.renderRollingNumber('cd-days', dStr, this.prevDigits.days, forceAll);
    this.renderRollingNumber('cd-hours', hStr, this.prevDigits.hours, forceAll);
    this.renderRollingNumber('cd-minutes', mStr, this.prevDigits.minutes, forceAll);
    this.renderRollingNumber('cd-seconds', sStr, this.prevDigits.seconds, forceAll);

    this.prevDigits = { days: dStr, hours: hStr, minutes: mStr, seconds: sStr };
  }

  private renderRollingNumber(containerId: string, nextVal: string, prevVal: string, force: boolean): void {
    if (!force && nextVal === prevVal) return;
    const container = document.getElementById(containerId);
    if (!container) return;

    // Ensure slot count matches digit count (handles 3-digit day counts gracefully if after Dec 25)
    while (container.children.length < nextVal.length) {
      const slot = document.createElement('span');
      slot.className = 'digit-slot';
      const inner = document.createElement('span');
      inner.className = 'digit-val';
      slot.appendChild(inner);
      container.appendChild(slot);
    }
    while (container.children.length > nextVal.length) {
      container.lastElementChild?.remove();
    }

    for (let i = 0; i < nextVal.length; i++) {
      const ch = nextVal[i];
      const slot = container.children[i] as HTMLElement;
      const valEl = slot.firstElementChild as HTMLElement;
      if (force || valEl.textContent !== ch) {
        valEl.textContent = ch;
        if (!force) {
          valEl.classList.remove('is-rolling-in');
          void valEl.offsetWidth; // restart animation cleanly
          valEl.classList.add('is-rolling-in');
        }
      }
    }
  }

  private syncStageAndDateUI(): void {
    this.elStageBadge.textContent = getStageLabel(this.currentGrowth.stage, this.i18n.current);
    this.elDateDisplay.textContent = this.lastCountdown.beijing.formattedDate;
    this.renderAboutDynamicContent();
  }

  // ==================== UI BINDINGS & MODALS ====================

  private bindUI(): void {
    // Intro controls
    document.getElementById('btn-skip-intro')?.addEventListener('click', () => {
      this.scene?.skipOpening();
    });

    this.btnIntroSound.addEventListener('click', async () => {
      const on = await this.audio.toggle();
      this.syncAudioButtons(on);
    });

    // Top HUD controls
    this.btnAudio.addEventListener('click', async () => {
      const on = await this.audio.toggle();
      this.syncAudioButtons(on);
      this.showWhisper(on ? this.i18n.t.whisperAudioOn : this.i18n.t.whisperAudioOff);
    });

    document.getElementById('btn-wish')?.addEventListener('click', () => {
      this.renderSavedWishList();
      this.openModal('modal-wish');
    });

    document.getElementById('btn-card')?.addEventListener('click', () => {
      this.openGreetingCardStudio();
    });

    this.btnFullscreen.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    document.addEventListener('fullscreenchange', () => {
      this.btnFullscreen.classList.toggle('is-active', Boolean(document.fullscreenElement));
    });

    document.getElementById('btn-lang')?.addEventListener('click', () => {
      this.i18n.toggle();
      this.updateMobileHint();
      this.syncStageAndDateUI();
      this.updateCountdownUI(true);
      this.syncAudioButtons(this.audio.isEnabled);
    });

    document.getElementById('btn-about')?.addEventListener('click', () => {
      this.renderAboutDynamicContent();
      this.syncQualityPills();
      this.openModal('modal-about');
    });

    document.getElementById('btn-replay-intro')?.addEventListener('click', () => {
      this.closeAllModals();
      this.elFinaleOverlay.classList.remove('is-visible');
      this.elFinaleOverlay.setAttribute('aria-hidden', 'true');
      this.elHudHeader.classList.add('hud-hidden');
      this.elHudFooter.classList.add('hud-hidden');
      this.elIntroOverlay.classList.remove('is-hidden');
      this.scene?.playOpening(false);
    });

    document.getElementById('btn-replay-finale')?.addEventListener('click', () => {
      this.triggerChristmasFinale();
    });

    // Wish Form
    const wishText = document.getElementById('wish-text') as HTMLTextAreaElement;
    const wishAuthor = document.getElementById('wish-author') as HTMLInputElement;
    const wishCharCount = document.getElementById('wish-char-count')!;

    wishText.addEventListener('input', () => {
      wishCharCount.textContent = String(wishText.value.length);
    });

    document.getElementById('wish-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = wishText.value.trim();
      if (!text) return;
      const author = wishAuthor.value.trim();
      const saved = this.wishStore.add(text, author, this.lastCountdown.beijing.formattedDate);

      wishText.value = '';
      wishCharCount.textContent = '0';
      this.closeAllModals();

      this.audio.playWishLaunch();
      this.scene?.launchNewWish(saved, () => {
        this.audio.playWishAttach();
        this.showWhisper(this.i18n.t.wishAddedToast);
      });
    });

    // Greeting Card Studio controls
    const cardMsg = document.getElementById('card-message') as HTMLTextAreaElement;
    const cardFrom = document.getElementById('card-from') as HTMLInputElement;
    cardMsg.addEventListener('input', () => this.redrawGreetingCard());
    cardFrom.addEventListener('input', () => this.redrawGreetingCard());

    document.getElementById('btn-card-refresh')?.addEventListener('click', () => {
      this.captureSceneForCard();
      this.redrawGreetingCard();
    });

    document.getElementById('btn-card-download')?.addEventListener('click', () => {
      const preview = document.getElementById('card-preview-canvas') as HTMLCanvasElement;
      downloadGreetingCard(preview, this.lastCountdown.beijing.formattedDate);
      this.audio.playBellChime();
      this.showWhisper(this.i18n.t.cardSavedToast);
    });

    // Quality switcher pills
    document.querySelectorAll<HTMLButtonElement>('.q-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tier = btn.dataset.quality as QualityTier;
        if (!tier) return;
        this.currentQuality = tier;
        localStorage.setItem('until-christmas-quality', tier);
        this.scene?.setQuality(tier);
        this.syncQualityPills();
      });
    });

    // Close modal backdrops & buttons
    document.querySelectorAll<HTMLElement>('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => this.closeAllModals());
    });
    document.querySelectorAll<HTMLElement>('.sheet-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) this.closeAllModals();
      });
    });

    // Keyboard shortcuts: Esc closes modal, 'A' summons Aurora Symphony, Shift+D toggles Dev Time Studio
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement)?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA';

      if (e.key === 'Escape') {
        this.closeAllModals();
        return;
      }
      if (inInput) return;

      if (e.shiftKey && (e.key === 'D' || e.key === 'd')) {
        e.preventDefault();
        this.toggleDebugPanel();
      } else if (!e.shiftKey && !e.ctrlKey && !e.metaKey && (e.key === 'a' || e.key === 'A')) {
        this.scene?.toggleAuroraSymphony();
      }
    });

    // Debug panel buttons
    document.getElementById('debug-close')?.addEventListener('click', () => this.toggleDebugPanel(false));

    document.querySelectorAll<HTMLButtonElement>('[data-debug-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.debugDate!;
        document.querySelectorAll('[data-debug-date]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');

        if (val === 'real') {
          this.timeEngine.setSimulatedTime(null);
        } else {
          this.timeEngine.setSimulatedTime(val);
        }
        this.finaleTriggeredForDay = false;
        this.updateCountdownUI(true);
      });
    });

    document.querySelectorAll<HTMLButtonElement>('[data-debug-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.dataset.debugAction;
        if (action === 'galaxy') this.scene?.toggleGalaxyMode();
        else if (action === 'meteor') {
          this.scene?.triggerMeteorShower();
          this.audio.playMeteor();
          this.showWhisper(this.i18n.t.whisperMeteor);
        } else if (action === 'aurora') this.scene?.toggleAuroraSymphony();
        else if (action === 'snowman') this.scene?.triggerSnowmanEasterEgg();
        else if (action === 'finale') this.triggerChristmasFinale();
      });
    });
  }

  private syncAudioButtons(on: boolean): void {
    this.btnAudio.classList.toggle('is-active', on);
    const labelSpan = this.btnIntroSound.querySelector<HTMLElement>('[data-i18n]');
    if (labelSpan) {
      labelSpan.textContent = on ? this.i18n.t.introSoundOn : this.i18n.t.introSound;
    }
  }

  private syncQualityPills(): void {
    document.querySelectorAll<HTMLButtonElement>('.q-pill').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.quality === this.currentQuality);
    });
  }

  private updateMobileHint(): void {
    const hint = document.getElementById('interaction-hint');
    if (!hint) return;
    const isTouch = 'ontouchstart' in window || window.innerWidth < 768;
    hint.textContent = isTouch ? this.i18n.t.hintMobile : this.i18n.t.hintDefault;
  }

  private renderSavedWishList(): void {
    const container = document.getElementById('wish-list-section')!;
    const wishes = this.wishStore.getAll();
    container.innerHTML = '';
    if (wishes.length === 0) return;

    const title = document.createElement('div');
    title.className = 'wish-list-title';
    title.textContent = `${this.i18n.t.wishSavedList} (${wishes.length})`;
    container.appendChild(title);

    wishes.forEach((w) => {
      const row = document.createElement('div');
      row.className = 'wish-item';

      const info = document.createElement('div');
      const txt = document.createElement('div');
      txt.className = 'wish-item-text';
      txt.textContent = w.text;

      const meta = document.createElement('div');
      meta.className = 'wish-item-meta';
      meta.textContent = `${w.author || this.i18n.t.wishEmptyAuthor} · ${w.createdAt}`;
      info.append(txt, meta);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'wish-remove-btn';
      del.textContent = this.i18n.t.wishDelete;
      del.addEventListener('click', () => {
        this.wishStore.remove(w.id);
        this.scene?.removeWish(w.id);
        this.renderSavedWishList();
      });

      row.append(info, del);
      container.appendChild(row);
    });
  }

  private openPlaque(kicker: string, body: string, meta: string, removableWishId?: string): void {
    document.getElementById('plaque-kicker')!.textContent = kicker;
    document.getElementById('plaque-body')!.textContent = body;
    document.getElementById('plaque-meta')!.textContent = meta;

    const actions = document.getElementById('plaque-actions')!;
    actions.innerHTML = '';
    if (removableWishId) {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ghost-pill';
      delBtn.textContent = this.i18n.t.wishDelete;
      delBtn.addEventListener('click', () => {
        this.wishStore.remove(removableWishId);
        this.scene?.removeWish(removableWishId);
        this.closeAllModals();
      });
      actions.appendChild(delBtn);
    }

    this.openModal('modal-plaque');
  }

  private openGreetingCardStudio(): void {
    this.captureSceneForCard();
    const cardMsg = document.getElementById('card-message') as HTMLTextAreaElement;
    if (!cardMsg.value.trim()) {
      cardMsg.value = this.i18n.t.cardDefaultMsg;
    }
    this.redrawGreetingCard();
    this.openModal('modal-card');
  }

  private captureSceneForCard(): void {
    const src = this.scene ? this.scene.captureSnapshot() : this.fallback?.getCanvas();
    if (!src) return;
    const copy = document.createElement('canvas');
    copy.width = src.width;
    copy.height = src.height;
    const ctx = copy.getContext('2d');
    ctx?.drawImage(src, 0, 0);
    this.latestSnapshotCanvas = copy;
  }

  private redrawGreetingCard(): void {
    if (!this.latestSnapshotCanvas) return;
    const target = document.getElementById('card-preview-canvas') as HTMLCanvasElement;
    const msg = (document.getElementById('card-message') as HTMLTextAreaElement).value;
    const from = (document.getElementById('card-from') as HTMLInputElement).value;
    renderGreetingCard(target, {
      snapshotCanvas: this.latestSnapshotCanvas,
      message: msg,
      from,
      countdown: this.lastCountdown,
      stageName: getStageLabel(this.currentGrowth.stage, this.i18n.current),
      lang: this.i18n.current
    });
  }

  private renderAboutDynamicContent(): void {
    const stageList = document.getElementById('about-stage-list')!;
    stageList.innerHTML = '';
    const lang = this.i18n.current;

    GROWTH_STAGES.forEach((st) => {
      const li = document.createElement('li');
      if (st.id === this.currentGrowth.stage.id) li.classList.add('is-current');
      const range = document.createElement('span');
      range.className = 'stage-range';
      range.textContent = lang === 'zh' ? st.rangeZh : st.rangeEn;
      const title = document.createElement('strong');
      title.textContent = lang === 'zh' ? `${st.nameZh} — ` : `${st.nameEn} — `;
      const desc = document.createTextNode(lang === 'zh' ? st.descZh : st.descEn);
      li.append(range, title, desc);
      stageList.appendChild(li);
    });

    const secretsList = document.getElementById('about-secrets-list')!;
    secretsList.innerHTML = '';
    this.i18n.t.secrets.forEach((line) => {
      const li = document.createElement('li');
      li.textContent = `✦ ${line}`;
      secretsList.appendChild(li);
    });
  }

  private showWhisper(text: string): void {
    if (this.whisperTimer !== null) clearTimeout(this.whisperTimer);
    this.elWhisperToast.textContent = text;
    this.elWhisperToast.classList.add('is-visible');
    this.whisperTimer = window.setTimeout(() => {
      this.elWhisperToast.classList.remove('is-visible');
    }, 3600);
  }

  private openModal(id: string): void {
    this.closeAllModals();
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
  }

  private closeAllModals(): void {
    document.querySelectorAll<HTMLElement>('.sheet-backdrop.is-open').forEach((el) => {
      el.classList.remove('is-open');
      el.setAttribute('aria-hidden', 'true');
    });
  }

  private checkDebugUrlParam(): void {
    const params = new URLSearchParams(window.location.search);
    if (params.get('debug') === '1') {
      this.toggleDebugPanel(true);
    }
  }

  private toggleDebugPanel(force?: boolean): void {
    const open = force !== undefined ? force : !this.elDebugPanel.classList.contains('is-open');
    this.elDebugPanel.classList.toggle('is-open', open);
    this.elDebugPanel.setAttribute('aria-hidden', String(!open));
  }

  public dispose(): void {
    if (this.countdownTimer !== null) clearInterval(this.countdownTimer);
    if (this.whisperTimer !== null) clearTimeout(this.whisperTimer);
    this.scene?.dispose();
    this.fallback?.dispose();
    this.audio.dispose();
  }
}

const app = new UntilChristmasApp();
window.addEventListener('beforeunload', () => app.dispose());
