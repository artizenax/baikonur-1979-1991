// 拜科努尔 BAIKONUR (1979–1991) 核心模拟经营引擎与 UI 控制器

const DATA = window.BAIKONUR_DATA;
const STAMP_STORAGE_KEY = "baikonur_1979_1991_stamps_v2";
const RADIO_VOL_STORAGE_KEY = "baikonur_radio_volume_v1";
const SFX_MUTE_STORAGE_KEY = "baikonur_sfx_muted_v1";
const TUTORIAL_SEEN_KEY = "baikonur_tutorial_seen_v1";

// 货币格式化（内部 1.0 = 100 万卢布；1.0 外汇 = 100 万美元）
const fmtRub = (v, withUnit = true, signed = false) => {
  const n = Math.round((Number(v) || 0) * 100);
  const abs = Math.abs(n);
  const prefix = n < 0 ? "-" : signed && n > 0 ? "+" : "";
  return `${prefix}${abs}${withUnit ? " 万卢布" : "万"}`;
};
const fmtUsd = (v, withUnit = true, signed = false) => {
  const n = Math.round((Number(v) || 0) * 100);
  const abs = Math.abs(n);
  const prefix = n < 0 ? "-" : signed && n > 0 ? "+" : "";
  return `${prefix}${abs}${withUnit ? " 万美元" : "万"}`;
};

// 程序合成按键音效系统（Web Audio API）：L 为重型主台机械开关，S 为清脆微动开关
const SFX = {
  ctx: null,
  masterGain: null,
  noiseBuffer: null,
  muted: false,
  volume: 0.72,
  initialized: false,

  init() {
    if (this.initialized) return;
    this.initialized = true;

    if (localStorage.getItem(SFX_MUTE_STORAGE_KEY) === "1") {
      this.muted = true;
    }

    // 全局点击音效分发（捕获阶段触发，确保按钮重绘前即时发声）
    document.addEventListener(
      "click",
      (e) => {
        const target = e.target && e.target.closest("button, .rd-map-node");
        if (!target) return;
        if (target.disabled || target.getAttribute("aria-disabled") === "true") return;
        if (target.classList.contains("rd-map-node") && typeof TechMap !== "undefined" && TechMap.wasDragged) {
          return;
        }
        const isLarge = target.matches(
          ".btn-start-game, .btn-start-sec, .btn-commit, .btn-commit-mini, .base-building-btn, .btn-back-hub, .top-actions button, .modal-footer button, #btn-tour-skip"
        );
        this.play(isLarge ? "L" : "S");
      },
      true
    );

    this.syncUI();
  },

  ensureContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.08);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        ch[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  },

  _playTone(ctx, { type, startFreq, endFreq, startTime, dur, peakGain }) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + dur);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.005);
  },

  _playNoise(ctx, { filterType, freq, q, startTime, dur, peakGain }) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
    src.stop(startTime + dur + 0.005);
  },

  _triggerSynth(ctx, kind) {
    this.masterGain.gain.setValueAtTime(this.volume, ctx.currentTime);
    const t = ctx.currentTime + 0.003;

    if (kind === "L") {
      // 重型控制台机械拨动/锁止声
      this._playTone(ctx, { type: "triangle", startFreq: 210, endFreq: 62, startTime: t, dur: 0.095, peakGain: 0.42 });
      this._playTone(ctx, { type: "square", startFreq: 460, endFreq: 145, startTime: t, dur: 0.042, peakGain: 0.14 });
      this._playNoise(ctx, { filterType: "bandpass", freq: 1350, q: 1.6, startTime: t, dur: 0.026, peakGain: 0.28 });
      this._playTone(ctx, { type: "triangle", startFreq: 310, endFreq: 125, startTime: t + 0.022, dur: 0.048, peakGain: 0.18 });
    } else {
      // 精密仪器清脆微动按键声
      this._playTone(ctx, { type: "triangle", startFreq: 1080, endFreq: 440, startTime: t, dur: 0.036, peakGain: 0.24 });
      this._playTone(ctx, { type: "sine", startFreq: 1850, endFreq: 780, startTime: t, dur: 0.022, peakGain: 0.12 });
      this._playNoise(ctx, { filterType: "highpass", freq: 2400, q: 0.9, startTime: t, dur: 0.015, peakGain: 0.18 });
    }
  },

  play(kind = "S") {
    if (this.muted) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      if (ctx.state === "suspended") {
        ctx.resume().then(() => this._triggerSynth(ctx, kind)).catch(() => {});
      } else {
        this._triggerSynth(ctx, kind);
      }
    } catch (_) {
      // 忽略受限环境音频异常
    }
  },

  toggleMute() {
    this.muted = !this.muted;
    localStorage.setItem(SFX_MUTE_STORAGE_KEY, this.muted ? "1" : "0");
    this.syncUI();
    if (!this.muted) this.play("S");
  },

  syncUI() {
    document.querySelectorAll(".js-sfx-toggle").forEach((btn) => {
      btn.textContent = this.muted ? "🔕 音效关" : "🔔 音效开";
      btn.classList.toggle("muted", this.muted);
    });
  }
};

// 拜科努尔短波电台系统：随机洗牌播放 + 音量/静音 + 暂停/换台
const Radio = {
  audio: null,
  queue: [],
  cursor: 0,
  volume: 0.45,
  muted: false,
  userPaused: false,
  failStreak: 0,
  initialized: false,

  init() {
    if (this.initialized) return;
    this.initialized = true;

    const savedVol = Number(localStorage.getItem(RADIO_VOL_STORAGE_KEY));
    if (!Number.isNaN(savedVol) && savedVol >= 0 && savedVol <= 1) {
      this.volume = savedVol;
    }

    this.audio = new Audio();
    this.audio.preload = "metadata";
    this.audio.volume = this.volume;

    this.audio.addEventListener("ended", () => {
      this.failStreak = 0;
      this.nextTrack(true);
    });
    this.audio.addEventListener("canplay", () => {
      this.failStreak = 0;
    });
    this.audio.addEventListener("play", () => {
      this.failStreak = 0;
      this.updateUI();
    });
    this.audio.addEventListener("pause", () => this.updateUI());
    this.audio.addEventListener("timeupdate", () => this.updateTimeDisplay());
    this.audio.addEventListener("loadedmetadata", () => this.updateTimeDisplay());
    this.audio.addEventListener("error", () => {
      const badName = this.queue[this.cursor] || "未知曲目";
      this.failStreak += 1;
      console.warn("电台曲目加载失败，自动跳至下一首:", badName);
      if (!this.userPaused && this.queue.length > 1 && this.failStreak < this.queue.length) {
        setTimeout(() => this.nextTrack(true), 300);
      }
    });

    this.shuffleQueue();
    this.syncVolumeControl();
    if (this.queue.length) {
      this.loadCurrentTrack(false);
    } else {
      this.updateUI();
    }
  },

  shuffleQueue(avoidTrack = null) {
    const list = [...(DATA.RADIO_TRACKS || [])];
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    if (avoidTrack && list.length > 1 && list[0] === avoidTrack) {
      const swapIdx = 1 + Math.floor(Math.random() * (list.length - 1));
      [list[0], list[swapIdx]] = [list[swapIdx], list[0]];
    }
    this.queue = list;
    this.cursor = 0;
  },

  formatTrackTitle(filename) {
    const clean = String(filename || "").replace(/\.[^/.]+$/, "");
    const parts = clean.split(" - ");
    if (parts.length >= 2) {
      return `${parts[0]} — ${parts.slice(1).join(" - ")}`;
    }
    return clean;
  },

  formatSeconds(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  },

  loadCurrentTrack(autoPlay = false) {
    if (!this.queue.length) return;
    const filename = this.queue[this.cursor];
    this.audio.src = `radio/${encodeURIComponent(filename)}`;
    this.updateUI();
    if (autoPlay && !this.userPaused) {
      this.safePlay();
    }
  },

  safePlay() {
    if (!this.audio) return;
    const p = this.audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        this.updateUI();
      });
    }
  },

  startOnGameEnter() {
    this.init();
    if (!this.queue.length) return;
    if (!this.audio.src) {
      this.loadCurrentTrack(!this.userPaused);
    } else if (!this.userPaused && this.audio.paused) {
      this.safePlay();
    }
    this.updateUI();
  },

  pauseOnExitTitle() {
    if (this.audio && !this.audio.paused) {
      this.audio.pause();
    }
  },

  togglePlay() {
    this.init();
    if (!this.queue.length) return;
    if (!this.audio.src) {
      this.userPaused = false;
      this.loadCurrentTrack(true);
      return;
    }
    if (this.audio.paused) {
      this.userPaused = false;
      this.safePlay();
    } else {
      this.userPaused = true;
      this.audio.pause();
    }
    this.updateUI();
  },

  nextTrack(fromEnded = false) {
    this.init();
    if (!this.queue.length) return;
    const prevTrack = this.queue[this.cursor];
    if (this.cursor + 1 >= this.queue.length) {
      this.shuffleQueue(prevTrack);
    } else {
      this.cursor += 1;
    }
    if (!fromEnded) {
      this.userPaused = false;
    }
    this.loadCurrentTrack(!this.userPaused);
  },

  setVolume(val) {
    this.init();
    const num = Math.max(0, Math.min(100, Number(val)));
    this.volume = num / 100;
    this.audio.volume = this.volume;
    if (num > 0 && this.muted) {
      this.muted = false;
      this.audio.muted = false;
    }
    localStorage.setItem(RADIO_VOL_STORAGE_KEY, String(this.volume));
    this.syncVolumeControl();
  },

  toggleMute() {
    this.init();
    this.muted = !this.muted;
    this.audio.muted = this.muted;
    this.syncVolumeControl();
  },

  syncVolumeControl() {
    const pct = Math.round(this.volume * 100);
    document.querySelectorAll(".js-radio-slider").forEach((slider) => {
      slider.value = this.muted ? 0 : pct;
    });
    document.querySelectorAll(".js-radio-vol-val").forEach((valEl) => {
      valEl.textContent = this.muted ? "静音" : `${pct}%`;
    });
    document.querySelectorAll(".js-radio-mute").forEach((muteBtn) => {
      muteBtn.textContent = this.muted || pct === 0 ? "🔇" : pct < 40 ? "🔉" : "🔊";
    });
  },

  updateTimeDisplay() {
    if (!this.audio) return;
    const cur = this.formatSeconds(this.audio.currentTime);
    const dur = this.formatSeconds(this.audio.duration);
    document.querySelectorAll(".js-radio-time").forEach((timeEl) => {
      timeEl.textContent = `${cur} / ${dur}`;
    });
  },

  updateUI() {
    const queueText = `随机波段 ${this.queue.length ? this.cursor + 1 : 0}/${this.queue.length}`;
    document.querySelectorAll(".js-radio-queue").forEach((queueEl) => {
      queueEl.textContent = queueText;
    });

    const current = this.queue[this.cursor];
    const titleText = current ? this.formatTrackTitle(current) : "未检测到电台曲目";
    document.querySelectorAll(".js-radio-title").forEach((titleEl) => {
      titleEl.textContent = titleText;
      titleEl.title = titleText;
    });

    const isPlaying = this.audio && !this.audio.paused && !!this.audio.src;
    document.querySelectorAll(".js-radio-toggle").forEach((toggleBtn) => {
      toggleBtn.textContent = isPlaying ? "⏸ 暂停" : "▶ 播放";
    });
    document.querySelectorAll(".js-radio-led").forEach((led) => {
      led.classList.toggle("playing", isPlaying);
    });
    this.updateTimeDisplay();
  }
};

// 游戏核心状态机与 1979–1991 经营引擎
const Game = {
  state: null,

  init() {
    SFX.init();
    Radio.init();
    TechMap.init();
    Tutorial.init();
    this.startNewGame();
    this.showStartScreen();
  },

  showStartScreen() {
    document.getElementById("start-screen").classList.remove("hidden");
    document.getElementById("game-shell").classList.add("hidden");
    UI.renderStampBadges();
    Radio.updateUI();
    Radio.syncVolumeControl();
    SFX.syncUI();
  },

  enterGame(forceTutorial = false) {
    document.getElementById("start-screen").classList.add("hidden");
    document.getElementById("game-shell").classList.remove("hidden");
    if (!this.state || this.state.ended) {
      this.startNewGame();
    } else {
      UI.renderAll();
    }
    Radio.startOnGameEnter();
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (forceTutorial || !localStorage.getItem(TUTORIAL_SEEN_KEY)) {
      setTimeout(() => Tutorial.start(forceTutorial), 80);
    }
  },

  backToTitle() {
    this.showStartScreen();
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  createInitialState() {
    return {
      mIndex: 1, // 1..156 (1979.01 -> 1991.12)
      funds: 10.0,
      forex: 2.0,
      prestige: 60,
      military: 50,

      // 财政与外部规则修正
      nominalQuota: 9.2,
      baseUpkeep: 4.2,
      mandatoryLevy: 2.5,
      inflationExtra: 0.0,
      quotaMultiplier: 1.0,
      costInflationMult: 1.0, // 1989.11 东欧剧变后上升
      sanctionLevel: 0, // 0=缓和, 1=-20%, 2=-40%, 3=-65%
      commercialFrozen: false, // 极地五号后商业运载彻底停摆
      forexBlocked: false, // 渔夫后外汇兑换不可用
      westernRebound1988: false, // 1988.05 阿富汗撤军欧美试探回归
      afghanWithdrawal1989: false, // 1989.02 撤军完成军工补贴减半
      rdEfficiencyBonus: 0,

      // 暗账与事故隐患
      darkLedger: 0,
      hiddenDefect: 0,
      auditCleared: false,
      andropovEra: false,

      // 政治支线与时代节点标记
      olympicsGoalActive: false,
      olympicsGoalDone: false,
      columbiaPromise1984: false,
      sdiFullAccepted: false,
      chernobylRiskUntilM: 0,
      reserveCut: false,

      // 空间站状态
      station: {
        name: "礼炮 6 号（Salyut-6）",
        tier: 1, // 1=S6, 2=S7, 3=Mir, 4=Victory
        health: 75,
        mannedMonths: 0,
        monthsSinceManned: 0,
        deorbited: false,
        longStayDone: false
      },

      // 发射工位（新增 0 号终极工程专属发射槽 ult）
      pads: {
        pad1: { rel: 85, lockMonths: 0, selectedMission: "p1_soyuz_station" },
        pad2: { rel: 75, lockMonths: 0, selectedMission: "p2_standby" },
        ult: { lockMonths: 0, selectedMission: "ult_none" }
      },

      // 科技树状态（39节点）
      techDone: {},
      techProgress: {},
      activeTechs: [],
      techFilter: "available", // available | base | biz | deep | mil | done
      activeView: "hub", // hub | pad | rd | finance

      // 乘组排班
      assignedCrew: ["veteran", "engineer"],

      // 年度军方指标
      milQuotaTarget: 1,
      milQuotaDoneThisYear: 0,
      totalMilLaunches: 0,
      totalBizLaunches: 0,
      totalSciLaunches: 0,
      majorAccidents: 0,
      launchSuccesses: 0,
      launchFailures: 0,

      // 里程碑完成标志
      milestones: {
        salyut7Deployed: false,
        mirDeployed: false,
        victoryDeployed: false,
        buranFlown: false,
        veneraDone: false,
        deepProbeDone: false,
        saturnDone: false,
        uranusDone: false,
        neptuneDone: false,
        moonDone: false,
        marsOrbitDone: false
      },

      usedHiddenThisM: false,
      usedForexActionThisM: false,
      pendingEvent: null,
      ended: false,
      logs: []
    };
  },

  startNewGame() {
    this.state = this.createInitialState();

    this.addLog("1979.01", "你接管拜科努尔发射场，开启 1979–1991 十三年征程。开局每月自由活钱约 250 万卢布。", "pol");
    this.addLog("1979.01", "建议先研发基础技术【工艺改良 1】与【联盟飞船换代】，并可点击右侧“全景科技树图”规划通往 5 大终极结局的路线。", "good");

    UI.hideAllModals();
    UI.renderAll();
  },

  exportSave() {
    const s = this.state;
    if (!s) return;
    if (s.pendingEvent || !document.getElementById("report-modal").classList.contains("hidden")) {
      alert("请先完成当前突发事件抉择或关闭结算简报弹窗，再导出存档！");
      return;
    }

    const ym = this.getYearMonth();
    const stateClone = JSON.parse(JSON.stringify({ ...s, pendingEvent: null }));
    const payload = {
      game: "BAIKONUR_1979_1991",
      version: 1,
      exportedAt: new Date().toISOString(),
      ymLabel: ym.label,
      state: stateClone
    };

    const filename = `baikonur_save_${ym.label.replace(".", "-")}_m${s.mIndex}.json`;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    this.addLog(ym.label, `已导出本地进度存档：${filename}`, "good");
    UI.renderLogs();
    UI.showToast(`✓ 已导出存档文件：${filename}`);
  },

  triggerImportSave() {
    const input = document.getElementById("save-file-input");
    if (!input) return;
    input.value = "";
    input.click();
  },

  handleSaveFileInput(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.importSaveFromJson(String(reader.result || ""));
    };
    reader.onerror = () => {
      alert("读取存档文件失败，请重试！");
    };
    reader.readAsText(file, "utf-8");
  },

  importSaveFromJson(rawText) {
    let payload = null;
    try {
      payload = JSON.parse(rawText);
    } catch {
      alert("存档文件不是有效的 JSON 格式，导入失败！");
      return;
    }

    if (
      !payload ||
      payload.game !== "BAIKONUR_1979_1991" ||
      !payload.state ||
      typeof payload.state.mIndex !== "number" ||
      !payload.state.pads ||
      !payload.state.station
    ) {
      alert("无效的《拜科努尔》存档文件（缺少必要进度数据或格式不匹配）！");
      return;
    }

    const base = this.createInitialState();
    const raw = payload.state;
    const restored = {
      ...base,
      ...raw,
      station: { ...base.station, ...(raw.station || {}) },
      pads: {
        pad1: { ...base.pads.pad1, ...((raw.pads && raw.pads.pad1) || {}) },
        pad2: { ...base.pads.pad2, ...((raw.pads && raw.pads.pad2) || {}) },
        ult: { ...base.pads.ult, ...((raw.pads && raw.pads.ult) || {}) }
      },
      milestones: { ...base.milestones, ...(raw.milestones || {}) },
      techDone: { ...(raw.techDone || {}) },
      techProgress: { ...(raw.techProgress || {}) },
      activeTechs: Array.isArray(raw.activeTechs) ? raw.activeTechs.filter((id) => !!DATA.TECHS[id]).slice(0, 2) : [],
      assignedCrew: Array.isArray(raw.assignedCrew)
        ? raw.assignedCrew.filter((cid) => DATA.COSMONAUT_ROLES.some((r) => r.id === cid))
        : base.assignedCrew,
      logs: Array.isArray(raw.logs) ? raw.logs.slice(0, 60) : [],
      pendingEvent: null,
      ended: !!raw.ended
    };

    restored.mIndex = Math.max(1, Math.min(DATA.TOTAL_MONTHS, Math.round(restored.mIndex)));
    if (!["hub", "pad", "rd", "finance"].includes(restored.activeView)) {
      restored.activeView = "hub";
    }

    this.state = restored;
    if (Tutorial.active) Tutorial.close();
    UI.hideAllModals();

    // 若从标题页导入，直接进入游戏主指挥界面
    document.getElementById("start-screen").classList.add("hidden");
    document.getElementById("game-shell").classList.remove("hidden");
    Radio.startOnGameEnter();

    const ym = this.getYearMonth();
    this.addLog(ym.label, `已读取存档，回溯至 ${ym.fullLabel}（第 ${restored.mIndex}/${DATA.TOTAL_MONTHS} 月）进度。`, "pol");
    UI.renderAll();
    if (restored.activeView === "rd") {
      TechMap.render();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    UI.showToast(`✓ 已导入存档，回溯至 ${ym.fullLabel}（第 ${restored.mIndex}/${DATA.TOTAL_MONTHS} 月）`);
  },

  getYearMonth(mIdx = this.state.mIndex) {
    const year = 1979 + Math.floor((mIdx - 1) / 12);
    const month = ((mIdx - 1) % 12) + 1;
    const mm = String(month).padStart(2, "0");
    return { year, month, label: `${year}.${mm}`, fullLabel: `${year} 年 ${month} 月` };
  },

  getEraLabel(mIdx = this.state.mIndex) {
    if (mIdx <= 46) return "勃列日涅夫时期 · 停滞与惯性（潜规则可用）";
    if (mIdx <= 61) return "安德罗波夫时期 · 纪律与反腐审计";
    if (mIdx <= 74) return "契尔年科时期 · 回潮与求稳（失败惩罚×2）";
    if (mIdx <= 130) return "戈尔巴乔夫时期 · 加速发展与公开化";
    return "东欧剧变与帝国黄昏 · 卢布崩塌";
  },

  // 统计基础科技带来的成本减免与成功率加成
  getTechLaunchModifiers(padKey, isManned) {
    const t = this.state.techDone;
    let costSave = 0;
    let probAdd = 0;

    if (t.B_CRAFT1) { costSave += 0.2; probAdd += 2; }
    if (t.B_ENG1) { costSave += 0.2; probAdd += 3; }
    if (t.B_CRAFT2) { costSave += 0.3; probAdd += 3; }
    if (t.B_ENG2) { costSave += 0.3; probAdd += 3; }
    if (t.B_CRAFT3) { costSave += 0.3; probAdd += 3; }
    if (t.B_ENG3) { costSave += 0.4; probAdd += 4; }
    if (t.B_CRAFT_ULT) { costSave += 1.0; probAdd += 6; }

    if (padKey === "pad2") {
      if (t.B_ENERGIA) { costSave += 0.5; probAdd += 4; }
      if (t.B_NR) { costSave += 0.6; probAdd += 4; }
      if (t.B_SIGMA) { costSave += 0.8; probAdd += 5; }
    }

    if (isManned) {
      if (t.B_SOYUZ_T) probAdd += 3;
      if (t.B_BURAN && this.state.milestones.buranFlown) probAdd += 4;
      if (t.B_BURAN2) probAdd += 5;
    }

    return { costSave: +costSave.toFixed(1), probAdd };
  },

  // 计算月度固定财政收支明细
  calcFiscalBreakdown() {
    const s = this.state;
    const t = s.techDone;
    const ms = s.milestones;
    const milScale = s.afghanWithdrawal1989 ? 0.5 : 1.0;

    let baseQuota = s.nominalQuota * s.quotaMultiplier;
    let extraBonuses = 0;

    // 军事航天固定补贴（1989阿富汗撤军后减半）
    if (t.M_RECON) extraBonuses += 0.9 * milScale;
    if (t.M_POLYUS1) extraBonuses += 1.0 * milScale;
    if (t.M_POLYUS5) extraBonuses += 1.2 * milScale;
    if (t.M_FISHER) extraBonuses += 1.5 * milScale;
    if (s.sdiFullAccepted) extraBonuses += 1.4 * milScale;

    // 深空探索科研附加拨款
    if (ms.veneraDone) extraBonuses += 0.4;
    if (ms.deepProbeDone) extraBonuses += 0.4;
    if (ms.saturnDone) extraBonuses += 0.4;
    if (ms.uranusDone) extraBonuses += 0.5;
    if (ms.neptuneDone) extraBonuses += 0.5;

    // 军方关系好坏对预算的影响
    if (s.military >= 75) extraBonuses += 0.6 * milScale;
    else if (s.military < 30) extraBonuses -= 1.5;

    let totalIn = +(baseQuota + extraBonuses).toFixed(1);

    let upkeep = (s.baseUpkeep + s.inflationExtra) * s.costInflationMult;
    if (s.station.tier === 2) upkeep += 0.4;
    if (s.station.tier === 3) upkeep += 0.6;
    if (s.station.tier === 4) upkeep += 0.8;
    if (s.reserveCut) upkeep -= 0.35;

    let levy = s.mandatoryLevy + (s.milQuotaTarget > 1 ? 0.5 : 0);

    // 在研科技每月投入
    let rdBurn = 0;
    s.activeTechs.forEach((tid) => {
      rdBurn += DATA.TECHS[tid].upkeepPerM;
    });

    // 乘组津贴
    let crewCost = 0;
    const p1m = s.pads.pad1.selectedMission;
    if (s.pads.pad1.lockMonths === 0 && p1m === "p1_soyuz_station") {
      s.assignedCrew.forEach((cid) => {
        const role = DATA.COSMONAUT_ROLES.find((r) => r.id === cid);
        if (role) crewCost += role.cost;
      });
    }

    // 发射任务计划支出
    let launchCost = 0;
    if (s.pads.pad1.lockMonths === 0 && p1m) {
      launchCost += this.getMissionCost("pad1", p1m);
    }
    const p2m = s.pads.pad2.selectedMission;
    if (s.pads.pad2.lockMonths === 0 && p2m) {
      launchCost += this.getMissionCost("pad2", p2m);
    }
    const ultm = s.pads.ult.selectedMission;
    if (s.pads.ult.lockMonths === 0 && ultm && ultm !== "ult_none") {
      launchCost += this.getMissionCost("ult", ultm);
    }

    const fixedNet = +(totalIn - upkeep - levy).toFixed(1);
    const projectedEndFunds = +(s.funds + fixedNet - rdBurn - crewCost - launchCost).toFixed(1);

    return {
      baseQuota: +baseQuota.toFixed(1),
      extraBonuses: +extraBonuses.toFixed(1),
      totalIn,
      upkeep: +upkeep.toFixed(1),
      levy: +levy.toFixed(1),
      fixedNet,
      rdBurn: +rdBurn.toFixed(1),
      crewCost: +crewCost.toFixed(1),
      launchCost: +launchCost.toFixed(1),
      projectedEndFunds
    };
  },

  getMissionCost(padKey, missionId) {
    const s = this.state;
    const list =
      padKey === "pad1"
        ? DATA.PAD1_MISSIONS
        : padKey === "pad2"
          ? DATA.PAD2_MISSIONS
          : DATA.ULT_MISSIONS;
    const m = list.find((x) => x.id === missionId);
    if (!m) return 0;
    if (missionId === "ult_none") return 0;

    let cost = m.cost * s.costInflationMult;
    if (missionId === "p1_standby" || missionId === "p2_standby") {
      return +cost.toFixed(1);
    }
    if (missionId === "p1_maint" || missionId === "p2_maint") {
      return +cost.toFixed(1);
    }

    const mods = this.getTechLaunchModifiers(padKey === "ult" ? "pad2" : padKey, m.manned);
    const capSave = missionId === "p2_ult_elevator" ? Math.min(4.0, mods.costSave) : mods.costSave;
    const minFloor = padKey === "pad1" ? 0.8 : 1.5;
    cost = Math.max(minFloor, cost - capSave);
    return +cost.toFixed(1);
  },

  getShipCapacity() {
    const s = this.state;
    if (s.techDone.B_BURAN && s.milestones.buranFlown) return 4;
    if (s.techDone.B_SOYUZ_T) return 3;
    return 2;
  },

  isTechAvailable(techId) {
    const s = this.state;
    if (s.techDone[techId]) return { ok: false, reason: "已列装" };
    const t = DATA.TECHS[techId];
    for (const req of t.prereqs) {
      if (!s.techDone[req]) {
        return { ok: false, reason: `需前置：${DATA.TECHS[req].name}` };
      }
    }
    if (t.reqMission && !s.milestones[t.reqMission]) {
      const labelMap = {
        buranFlown: "需完成暴风雪试飞",
        deepProbeDone: "需发射火/日探测器",
        marsOrbitDone: "需完成绕火飞行"
      };
      return { ok: false, reason: labelMap[t.reqMission] || "需前置任务" };
    }
    return { ok: true, reason: "" };
  },

  setTechFilter(catId) {
    this.state.techFilter = catId;
    UI.renderTechTree();
  },

  switchView(viewId) {
    if (!["hub", "pad", "rd", "finance"].includes(viewId)) return;
    this.state.activeView = viewId;
    UI.renderSideNav();
    if (viewId === "rd") {
      TechMap.render();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  selectMission(padKey, missionId) {
    const s = this.state;
    if (s.ended || s.pendingEvent) return;
    if (s.pads[padKey].lockMonths > 0) return;
    s.pads[padKey].selectedMission = missionId;

    const cap = this.getShipCapacity();
    if (s.assignedCrew.length > cap) {
      s.assignedCrew = s.assignedCrew.slice(0, cap);
    }
    UI.renderAll();
  },

  toggleCrewRole(roleId) {
    const s = this.state;
    if (s.ended || s.pendingEvent) return;
    if (s.reserveCut && roleId === "reserve") return;

    const idx = s.assignedCrew.indexOf(roleId);
    if (idx >= 0) {
      s.assignedCrew.splice(idx, 1);
    } else {
      const cap = this.getShipCapacity();
      if (s.assignedCrew.length >= cap) {
        s.assignedCrew.shift();
      }
      s.assignedCrew.push(roleId);
    }
    UI.renderAll();
  },

  autoAssignCrew() {
    const s = this.state;
    const cap = this.getShipCapacity();
    if (cap >= 4) {
      s.assignedCrew = s.reserveCut ? ["veteran", "engineer", "interkosmos"] : ["veteran", "engineer", "interkosmos", "reserve"];
    } else if (cap === 3) {
      s.assignedCrew = ["veteran", "engineer", "interkosmos"];
    } else {
      s.assignedCrew = s.station.health < 55 ? ["veteran", "engineer"] : ["engineer", "interkosmos"];
    }
    UI.renderAll();
  },

  toggleTech(techId) {
    const s = this.state;
    if (s.ended || s.pendingEvent) return;
    if (s.techDone[techId]) return;

    const idx = s.activeTechs.indexOf(techId);
    if (idx >= 0) {
      s.activeTechs.splice(idx, 1);
    } else {
      const avail = this.isTechAvailable(techId);
      if (!avail.ok) return;
      if (s.activeTechs.length >= 2) {
        alert("每月最多只能同时推进 2 个在研科技项目！请先暂停其中一项。");
        return;
      }
      s.activeTechs.push(techId);
    }
    UI.renderAll();
    if (!document.getElementById("techtree-modal").classList.contains("hidden")) {
      UI.renderFullTechTreeModal();
    }
  },

  // 总局调拨 & 隐藏账本操作
  doBureauAction(actionId) {
    const s = this.state;
    if (s.ended || s.pendingEvent) return;
    const ym = this.getYearMonth().label;

    if (actionId === "forex_to_funds") {
      if (s.forexBlocked || s.forex < 2.0) return;
      s.forex = +(s.forex - 2.0).toFixed(1);
      s.funds = +(s.funds + 4.5).toFixed(1);
      this.addLog(ym, "外汇结汇：动用 200 万美元外汇折换 +450 万卢布机动资金。", "good");
    } else if (actionId === "forex_upgrade_pads") {
      if (s.forexBlocked || s.forex < 3.0 || s.usedForexActionThisM) return;
      s.forex = +(s.forex - 3.0).toFixed(1);
      s.pads.pad1.rel = Math.min(95, s.pads.pad1.rel + 7);
      s.pads.pad2.rel = Math.min(92, s.pads.pad2.rel + 9);
      s.usedForexActionThisM = true;
      this.addLog(ym, "进口精密阀门与测试仪：消耗 300 万美元外汇，1号/200号工位可靠度回升。", "good");
    } else if (actionId === "skim_maint") {
      if (s.andropovEra || s.usedHiddenThisM) return;
      s.funds = +(s.funds + 2.2).toFixed(1);
      s.pads.pad1.rel = Math.max(35, s.pads.pad1.rel - 6);
      s.pads.pad2.rel = Math.max(30, s.pads.pad2.rel - 8);
      s.darkLedger += 1;
      s.hiddenDefect += 4;
      s.usedHiddenThisM = true;
      this.addLog(ym, "【暗账】挪用发射台维护费 +220 万卢布救急，工位隐患悄然升高(+4%)。", "bad");
    } else if (actionId === "fudge_rd") {
      if (s.andropovEra || s.usedHiddenThisM || s.activeTechs.length === 0) return;
      const tid = s.activeTechs[0];
      s.techProgress[tid] = (s.techProgress[tid] || 0) + 1.5;
      s.darkLedger += 1;
      s.hiddenDefect += 3;
      s.usedHiddenThisM = true;
      this.addLog(ym, `【暗账】虚报 ${DATA.TECHS[tid].name} 试车进度（+1.5 月账面进度），留下技术隐患(+3%)。`, "bad");
      this.checkTechCompletion();
    } else if (actionId === "cook_books") {
      if (s.andropovEra || s.usedHiddenThisM) return;
      s.prestige = Math.min(100, s.prestige + 4);
      s.darkLedger += 1;
      s.usedHiddenThisM = true;
      this.addLog(ym, "【暗账】向上级报喜不报忧：政治局声望 +4，但基层台账已留下涂改痕迹。", "pol");
    }

    UI.renderAll();
  },

  checkTechCompletion() {
    const s = this.state;
    const ym = this.getYearMonth().label;
    const stillActive = [];

    s.activeTechs.forEach((tid) => {
      const t = DATA.TECHS[tid];
      const prog = s.techProgress[tid] || 0;
      if (prog >= t.months) {
        s.techDone[tid] = true;
        this.addLog(ym, `科研突破！【${t.name}】正式定型列装！`, "good");

        if (tid === "B_SOYUZ_T") {
          this.addLog(ym, "联盟-T 换代完成！载人乘组容量从 2 人升至 3 人座。", "good");
        }
        if (tid === "M_ASAT") {
          s.military = Math.min(100, s.military + 8);
          s.sanctionLevel = Math.max(s.sanctionLevel, 2);
        }
        if (tid === "M_POLYUS1") {
          s.military = Math.min(100, s.military + 12);
          s.sanctionLevel = Math.max(s.sanctionLevel, 3);
          this.addLog(ym, "【极地一号】激怒西方，商业外汇收益骤降！", "pol");
        }
        if (tid === "M_POLYUS5") {
          s.military = Math.min(100, s.military + 14);
          s.commercialFrozen = true;
          if (["p1_biz_light", "p1_shuttle_biz"].includes(s.pads.pad1.selectedMission)) {
            s.pads.pad1.selectedMission = "p1_standby";
          }
          if (s.pads.pad2.selectedMission === "p2_biz_heavy") {
            s.pads.pad2.selectedMission = "p2_standby";
          }
          if (s.pads.ult.selectedMission === "p2_ult_belobog") {
            s.pads.ult.selectedMission = "ult_none";
          }
          this.addLog(ym, "警告：【极地五号】引发西方全面封杀，所有商业运载项目彻底停摆！", "bad");
        }
        if (tid === "M_FISHER") {
          s.military = Math.min(100, s.military + 15);
          s.forexBlocked = true;
          this.addLog(ym, "警告：【渔夫】武器平台曝光，西方全面金融切断，外汇兑换与进口已不可用！", "bad");
        }
      } else {
        stillActive.push(tid);
      }
    });

    s.activeTechs = stillActive;
  },

  // 回合主结算入口（1979.01 -> 1991.12，每月一回合）
  endMonth() {
    const s = this.state;
    if (s.ended || s.pendingEvent) return;

    if (s.pads.pad1.lockMonths === 0 && s.pads.pad1.selectedMission === "p1_soyuz_station") {
      if (s.assignedCrew.length === 0) {
        alert("1号工位选择了载人驻留任务，请至少编入 1 名航天员（或点击一键推荐排班）！");
        return;
      }
    }

    const ym = this.getYearMonth();
    const fiscal = this.calcFiscalBreakdown();
    const reportItems = [];
    const p1m = s.pads.pad1.selectedMission;
    const p2m = s.pads.pad2.selectedMission;
    const ultm = s.pads.ult.selectedMission;
    const hadLaunchOrMaint =
      (s.pads.pad1.lockMonths === 0 && p1m !== "p1_standby") ||
      (s.pads.pad2.lockMonths === 0 && p2m !== "p2_standby") ||
      (s.pads.ult.lockMonths === 0 && ultm !== "ult_none");

    // 1. 资金扣减与拨款结算
    s.funds = +(s.funds + fiscal.fixedNet - fiscal.rdBurn - fiscal.crewCost - fiscal.launchCost).toFixed(1);

    reportItems.push({
      good: fiscal.fixedNet >= 0,
      text: `月度财政结算：名义拨款及补贴 ${fmtRub(fiscal.totalIn, true, true)}，固定维持与军政摊派 -${fmtRub(fiscal.upkeep + fiscal.levy)}，科研与发射开销 -${fmtRub(fiscal.rdBurn + fiscal.crewCost + fiscal.launchCost)}。结余资金变为 ${fmtRub(s.funds)}。`
    });

    // 2. 推进科技进度
    const prevDoneCount = Object.keys(s.techDone).length;
    const rdStep = 1.0 + s.rdEfficiencyBonus;
    s.activeTechs.forEach((tid) => {
      s.techProgress[tid] = +((s.techProgress[tid] || 0) + rdStep).toFixed(2);
    });
    this.checkTechCompletion();
    const techJustFinished = Object.keys(s.techDone).length > prevDoneCount;

    // 3. 结算 1 号工位、200 号工位与 0 号终极工程发射槽
    let notableIssue = false;
    let ultimateEndingTriggered = null;
    const prevFailCount = s.launchFailures;
    const prevMannedMonths = s.station.mannedMonths;

    this.resolvePad1(reportItems, ym);
    this.resolvePad2(reportItems, ym);
    ultimateEndingTriggered = this.resolveUltSlot(reportItems, ym);

    if (s.launchFailures > prevFailCount) notableIssue = true;

    // 若本月某项终极结局任务发射成功，先展示发射捷报再直接进入对应结局！
    if (ultimateEndingTriggered) {
      UI.openReportModal(`${ym.fullLabel} 世纪发射捷报`, reportItems, () => {
        this.triggerEnding(ultimateEndingTriggered, false);
      });
      UI.renderAll();
      return;
    }

    // 4. 载人飞行停滞惩罚
    if (s.station.mannedMonths > prevMannedMonths) {
      s.station.monthsSinceManned = 0;
    } else {
      s.station.monthsSinceManned += 1;
      if (s.station.monthsSinceManned >= 3) {
        s.prestige = Math.max(0, s.prestige - 2);
        notableIssue = true;
        reportItems.push({
          good: false,
          text: `政治问责：已连续 ${s.station.monthsSinceManned} 个月未向空间站派驻载人乘组，克里姆林宫声望 -2！`
        });
      }
    }

    // 5. 空间站月度自然损耗（-4%/月）
    if (!s.station.deorbited) {
      s.station.health = Math.max(0, s.station.health - 4);
      if (s.station.health === 0) {
        s.station.deorbited = true;
        s.prestige = Math.max(0, s.prestige - 20);
        notableIssue = true;
        reportItems.push({
          good: false,
          text: `特大灾难：在轨空间站【${s.station.name}】彻底失能坠毁！政治局暴怒（声望 -20），必须部署新核心舱才能恢复载人驻留！`
        });
        this.addLog(ym.label, `空间站【${s.station.name}】失能坠毁，声望暴跌 -20！`, "bad");
      } else if (s.station.health < 35) {
        s.prestige = Math.max(0, s.prestige - 3);
        notableIssue = true;
        reportItems.push({
          good: false,
          text: `预警：在轨空间站【${s.station.name}】状态恶化（${s.station.health}%），声望 -3，需尽快安排进步号补给或派工程师维修！`
        });
      }
    }

    // 6. 每年 12 月结算年度军方指标 & 通胀挤压
    if (ym.month === 12) {
      notableIssue = true;
      if (s.milQuotaDoneThisYear < s.milQuotaTarget) {
        s.military = Math.max(0, s.military - 16);
        s.prestige = Math.max(0, s.prestige - 9);
        s.funds = +(s.funds - 3.5).toFixed(1);
        reportItems.push({
          good: false,
          text: `${ym.year} 年度国防部指标未达标（${s.milQuotaDoneThisYear}/${s.milQuotaTarget}）！军方扣款 -350 万卢布，好感 -16，政治局声望 -9！`
        });
      } else {
        s.military = Math.min(100, s.military + 4);
        reportItems.push({
          good: true,
          text: `${ym.year} 年度国防指标按期交付（${s.milQuotaDoneThisYear}/${s.milQuotaTarget}），军方关系稳固。`
        });
      }
      s.milQuotaDoneThisYear = 0;
      s.inflationExtra = +(s.inflationExtra + 0.3).toFixed(2);
    }

    // 7. 1980 年 8 月底核对莫斯科奥运会献礼窗口
    if (s.olympicsGoalActive && ym.year === 1980 && ym.month === 8) {
      s.olympicsGoalActive = false;
      notableIssue = true;
      if (!s.olympicsGoalDone) {
        s.quotaMultiplier = +(s.quotaMultiplier * 0.88).toFixed(2);
        s.prestige = Math.max(0, s.prestige - 12);
        reportItems.push({
          good: false,
          text: "【莫斯科奥运会献礼落空】7–8月奥运窗口期未能完成载人空间站对接，克里姆林宫下调拨款基数 -12%！"
        });
      }
    }

    // 8. 1984 年 12 月核对 1981 哥伦比亚号战略承诺
    if (s.columbiaPromise1984 && ym.year === 1984 && ym.month === 12) {
      s.columbiaPromise1984 = false;
      notableIssue = true;
      if (s.milestones.buranFlown || s.milestones.mirDeployed || s.techDone.B_ENERGIA || s.milestones.deepProbeDone) {
        s.prestige = Math.min(100, s.prestige + 8);
        reportItems.push({
          good: true,
          text: "【1981 年战略承诺兑现】你在 1984 年底前拿出了能源号/和平号/暴风雪/深空成果，政治局投下信任票！"
        });
      } else {
        s.prestige = Math.max(0, s.prestige - 15);
        reportItems.push({
          good: false,
          text: "【1981 年战略承诺违约】你曾担保在 1984 年底前拿出硬核成果，如今爽约导致政治声望暴跌 -15！"
        });
      }
    }

    // 9. 检查即时崩盘（ED1 最坏结局：直到大厦崩塌）
    if (s.funds <= -15 || s.prestige <= 0) {
      this.addLog(ym.label, s.funds <= -15 ? "财政彻底破产，发不出燃料与工资！" : "政治局彻底失去信任，下令免职接管！", "bad");
      this.triggerEnding("ed1_collapse", true);
      return;
    }

    // 10. 1991 年 12 月（第 156 月）：苏联解体 · 终局结算
    if (s.mIndex >= DATA.TOTAL_MONTHS) {
      UI.openReportModal(`${ym.fullLabel} · 苏联解体前夜终局简报`, reportItems, () => {
        this.evaluateFinalEnding1991();
      });
      UI.renderAll();
      return;
    }

    // 推进到下一月
    s.mIndex += 1;
    s.usedHiddenThisM = false;
    s.usedForexActionThisM = false;

    ["pad1", "pad2"].forEach((pk) => {
      if (s.pads[pk].lockMonths > 0) {
        s.pads[pk].lockMonths -= 1;
        if (s.pads[pk].lockMonths === 0) {
          s.pads[pk].selectedMission = pk === "pad1" ? "p1_soyuz_station" : "p2_standby";
        }
      }
    });

    const smartChk = document.getElementById("chk-smart-report");
    const smartSkip = smartChk && smartChk.checked && !hadLaunchOrMaint && !notableIssue && !techJustFinished;

    if (smartSkip) {
      this.addLog(ym.label, `平稳度过（双工位待命），结余资金 ${fmtRub(s.funds)}。`, "normal");
      UI.renderAll();
      this.checkAndTriggerMonthEvent();
    } else {
      UI.openReportModal(`${ym.fullLabel} 飞行与经营结算简报`, reportItems, () => {
        this.checkAndTriggerMonthEvent();
      });
      UI.renderAll();
    }
  },

  applyForexPenalty(amount) {
    const s = this.state;
    if (s.forex >= amount) {
      s.forex = +(s.forex - amount).toFixed(1);
      return `违约赔付外汇 ${fmtUsd(amount)}`;
    }
    const paidFx = s.forex;
    const shortfall = +(amount - paidFx).toFixed(1);
    const fundsHit = +(shortfall * 2.0).toFixed(1);
    s.forex = 0;
    s.funds = +(s.funds - fundsHit).toFixed(1);
    return `外汇耗尽（赔付 ${fmtUsd(paidFx)}），不足部分按2倍折抵机动资金 -${fmtRub(fundsHit)}`;
  },

  getCommercialMultiplier() {
    const s = this.state;
    let mult = 1.0;
    if (s.sanctionLevel === 1) mult = 0.8;
    else if (s.sanctionLevel === 2) mult = 0.6;
    else if (s.sanctionLevel >= 3) mult = 0.35;

    if (s.westernRebound1988) mult *= 1.25;
    if (s.techDone.C_MAT_EXP) mult *= 1.25;
    return mult;
  },

  resolvePad1(reportItems, ym) {
    const s = this.state;
    const pad = s.pads.pad1;
    if (pad.lockMonths > 0) {
      reportItems.push({ good: false, text: "1号工位（加加林台）本月停飞检修中，无发射任务。" });
      return;
    }

    const mid = pad.selectedMission;
    if (!mid || mid === "p1_standby") {
      pad.rel = Math.min(95, pad.rel + 1);
      reportItems.push({ good: true, text: `1号工位常规待命，仅耗基础值守费（可靠度 ${pad.rel}%）。` });
      return;
    }
    if (mid === "p1_maint") {
      pad.rel = Math.min(95, pad.rel + 10);
      reportItems.push({ good: true, text: `1号工位完成停飞大修，可靠度回升至 ${pad.rel}%。` });
      return;
    }

    const m = DATA.PAD1_MISSIONS.find((x) => x.id === mid);
    const mods = this.getTechLaunchModifiers("pad1", m.manned);
    let successProb = pad.rel + 4 + mods.probAdd - s.hiddenDefect;
    if (m.manned && s.assignedCrew.includes("veteran")) successProb += 8;
    if (mid === "p1_progress") successProb += 5;
    successProb = Math.max(25, Math.min(97, successProb));

    const isSuccess = Math.random() * 100 < successProb;
    const wear = m.isCommercial ? 5 : 4;
    pad.rel = Math.max(38, pad.rel - wear);

    if (isSuccess) {
      s.launchSuccesses += 1;
      if (mid === "p1_soyuz_station") {
        if (s.station.deorbited) {
          s.prestige = Math.max(0, s.prestige - 2);
          reportItems.push({ good: false, text: "空间站已坠毁，联盟号仅在近地轨道进行空飞测试，未获得驻留政绩！" });
          return;
        }
        s.station.mannedMonths += 1;
        let prestGain = s.station.tier >= 3 ? 4 : s.station.tier === 2 ? 3 : 2;
        if (s.station.tier >= 2 && !s.station.longStayDone && s.station.mannedMonths >= 6) {
          s.station.longStayDone = true;
          prestGain += 8;
          this.addLog(ym.label, "突破连续 6 个月（180天+）空间站长驻纪录！政治局声望大涨！", "good");
        }

        let fxGain = s.station.tier >= 2 ? 0.5 : 0;
        if (s.techDone.C_DANCE && s.station.tier >= 2 && !s.commercialFrozen) {
          fxGain += 1.2;
        }
        if (s.techDone.C_TOURISM && !s.commercialFrozen) {
          fxGain += 1.6;
        }
        if (s.assignedCrew.includes("engineer")) {
          s.station.health = Math.min(100, s.station.health + 15);
          prestGain += 1;
        }
        if (s.assignedCrew.includes("interkosmos")) {
          prestGain += 2;
          fxGain += s.westernRebound1988 ? 1.2 : 0.8;
        }
        if (s.techDone.C_MAT_EXP && fxGain > 0) fxGain *= 1.2;

        if (s.olympicsGoalActive && ym.year === 1980 && (ym.month === 7 || ym.month === 8)) {
          s.olympicsGoalDone = true;
          s.olympicsGoalActive = false;
          prestGain *= 2;
          s.funds = +(s.funds + 4.0).toFixed(1);
          this.addLog(ym.label, "莫斯科奥运会献礼任务圆满对接！声望翻倍并获额外奖金 +400 万卢布！", "good");
        }

        fxGain = +fxGain.toFixed(1);
        s.prestige = Math.min(100, s.prestige + prestGain);
        s.forex = +(s.forex + fxGain).toFixed(1);
        reportItems.push({
          good: true,
          text: `1号工位【${m.name}】对接成功（${successProb.toFixed(0)}%概率）！声望 +${prestGain}${fxGain > 0 ? `，外汇 +${fmtUsd(fxGain)}` : ""}。`
        });
        this.addLog(ym.label, `载人对接成功，声望 +${prestGain}${fxGain > 0 ? `，外汇 +${fmtUsd(fxGain)}` : ""}。`, "good");
      } else if (mid === "p1_progress") {
        if (!s.station.deorbited) {
          s.station.health = Math.min(100, s.station.health + 22);
        }
        s.prestige = Math.min(100, s.prestige + 1);
        reportItems.push({ good: true, text: `进步号货运飞船顺利对接【${s.station.name}】，空间站健康度恢复至 ${s.station.health}%。` });
      } else if (mid === "p1_mil_sat") {
        s.milQuotaDoneThisYear += 1;
        s.totalMilLaunches += 1;
        s.military = Math.min(100, s.military + 6);
        const bonus = s.techDone.M_RECON ? 1.8 : 1.1;
        s.funds = +(s.funds + bonus).toFixed(1);
        reportItems.push({ good: true, text: `军用侦察卫星入轨成功！军方好感 +6，国防部补贴 +${fmtRub(bonus)}。` });
        this.addLog(ym.label, `完成军用卫星发射，国防补贴 +${fmtRub(bonus)}。`, "good");
      } else if (mid === "p1_biz_light" || mid === "p1_shuttle_biz") {
        s.totalBizLaunches += 1;
        let baseFx = mid === "p1_shuttle_biz" ? 3.2 : 1.5;
        let fx = +(baseFx * this.getCommercialMultiplier()).toFixed(1);
        s.forex = +(s.forex + fx).toFixed(1);
        reportItems.push({ good: true, text: `1号工位【${m.name}】发射成功！净赚创收外汇 +${fmtUsd(fx)}。` });
        this.addLog(ym.label, `1号工位商业发射成功，外汇 +${fmtUsd(fx)}。`, "good");
      }
    } else {
      s.launchFailures += 1;
      const penaltyMult =
        (s.mIndex >= 62 && s.mIndex <= 74 ? 2 : 1) *
        (s.mIndex <= s.chernobylRiskUntilM && m.manned ? 1.5 : 1);
      pad.rel = Math.max(30, pad.rel - 14);

      if (mid === "p1_soyuz_station") {
        if (s.assignedCrew.includes("veteran") && Math.random() < 0.45) {
          const pLoss = Math.round(4 * penaltyMult);
          s.prestige = Math.max(0, s.prestige - pLoss);
          pad.rel = Math.max(30, pad.rel - 4);
          reportItems.push({
            good: true,
            text: `惊险！飞船交会系统突发故障，老派指挥官临危转为纯手动操纵安全返航！保住乘组性命（声望 -${pLoss}）。`
          });
          this.addLog(ym.label, "飞船突发险情，老派试飞员硬核手动救回乘组！", "pol");
        } else {
          s.majorAccidents += 1;
          let pLoss = Math.round(14 * penaltyMult);
          if (s.assignedCrew.includes("interkosmos")) pLoss += 10;
          s.prestige = Math.max(0, s.prestige - pLoss);
          s.funds = +(s.funds - 3.0).toFixed(1);
          pad.lockMonths = 3;
          reportItems.push({
            good: false,
            text: `重大事故！1号工位载人任务发射失败！声望 -${pLoss}，事故调查罚款 -300 万卢布，工位停飞整顿 3 个月！`
          });
          this.addLog(ym.label, `1号工位载人发射重大事故！声望 -${pLoss}，罚款 -300 万卢布，封锁 3 月。`, "bad");
        }
      } else if (m.isCommercial) {
        const payText = this.applyForexPenalty(3.0);
        const pLoss = Math.round(10 * penaltyMult);
        s.prestige = Math.max(0, s.prestige - pLoss);
        pad.lockMonths = 2;
        reportItems.push({ good: false, text: `商业发射爆炸！${payText}，声望 -${pLoss}，1号工位停飞核查 2 个月！` });
        this.addLog(ym.label, `1号商业发射失败：${payText}，封锁 2 月。`, "bad");
      } else {
        s.military = Math.max(0, s.military - 10);
        s.funds = +(s.funds - 2.0).toFixed(1);
        const pLoss = Math.round(8 * penaltyMult);
        s.prestige = Math.max(0, s.prestige - pLoss);
        pad.lockMonths = 2;
        reportItems.push({ good: false, text: `1号工位【${m.name}】运载故障坠毁！罚款 -200 万卢布，军方 -10，声望 -${pLoss}，封锁 2 个月。` });
      }
    }
  },

  resolvePad2(reportItems, ym) {
    const s = this.state;
    const pad = s.pads.pad2;
    if (pad.lockMonths > 0) {
      reportItems.push({ good: false, text: "200号重型工位仍在停飞检修，无发射任务。" });
      return null;
    }

    const mid = pad.selectedMission;
    if (!mid || mid === "p2_standby") {
      pad.rel = Math.min(92, pad.rel + 1);
      reportItems.push({ good: true, text: `200号重型工位常规待命，仅耗基础值守费（可靠度 ${pad.rel}%）。` });
      return null;
    }
    if (mid === "p2_maint") {
      pad.rel = Math.min(92, pad.rel + 12);
      reportItems.push({ good: true, text: `200号重型工位完成大修保养，可靠度恢复至 ${pad.rel}%。` });
      return null;
    }

    const m = DATA.PAD2_MISSIONS.find((x) => x.id === mid);
    const mods = this.getTechLaunchModifiers("pad2", false);
    let successProb = 100;
    if (!m.guaranteedSuccess) {
      successProb = pad.rel + 5 + mods.probAdd - s.hiddenDefect;
      if (["p2_buran_test", "p2_moon", "p2_mars_orbit", "p2_ult_mars_land"].includes(mid)) {
        successProb -= 6; // 高风险深空/重型载人试飞额外风险
      }
      if (["p2_saturn", "p2_uranus", "p2_neptune", "p2_ult_petrel"].includes(mid)) {
        successProb -= 3;
      }
      successProb = Math.max(25, Math.min(97, successProb));
    }

    const isSuccess = m.guaranteedSuccess ? true : Math.random() * 100 < successProb;
    const wear = m.isCommercial || mid === "p2_buran_test" ? 6 : 5;
    pad.rel = Math.max(25, pad.rel - wear);

    if (isSuccess) {
      s.launchSuccesses += 1;
      if (mid === "p2_biz_heavy") {
        s.totalBizLaunches += 1;
        let baseFx = 3.4;
        if (s.techDone.B_ENERGIA) baseFx += 0.6;
        if (s.techDone.B_SIGMA) baseFx += 0.8;
        let fx = +(baseFx * this.getCommercialMultiplier()).toFixed(1);
        s.forex = +(s.forex + fx).toFixed(1);
        reportItems.push({ good: true, text: `质子重型商业载荷精准入轨！入账创收外汇 +${fmtUsd(fx)}。` });
        this.addLog(ym.label, `200号工位商业重型单成功，外汇 +${fmtUsd(fx)}。`, "good");
      } else if (mid === "p2_salyut7") {
        s.milestones.salyut7Deployed = true;
        s.station.name = "礼炮 7 号（Salyut-7）";
        s.station.tier = 2;
        s.station.health = 100;
        s.station.deorbited = false;
        s.prestige = Math.min(100, s.prestige + 12);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【里程碑】“礼炮 7 号”核心舱成功入轨！声望 +12，空间站换代！" });
        this.addLog(ym.label, "里程碑达成：礼炮7号核心舱入轨！", "good");
      } else if (mid === "p2_mir") {
        s.milestones.mirDeployed = true;
        s.station.name = "和平号空间站（Mir）";
        s.station.tier = 3;
        s.station.health = 100;
        s.station.deorbited = false;
        s.prestige = Math.min(100, s.prestige + 16);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【里程碑】大型轨道组装平台“和平号”顺利展开帆板！声望 +16！" });
        this.addLog(ym.label, "里程碑达成：和平号空间站入轨！", "good");
      } else if (mid === "p2_victory") {
        s.milestones.victoryDeployed = true;
        s.station.name = "胜利号新一代空间站（Pobeda）";
        s.station.tier = 4;
        s.station.health = 100;
        s.station.deorbited = false;
        s.prestige = Math.min(100, s.prestige + 18);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【里程碑】新一代巨型空间站“胜利号”入轨！声望 +18！" });
        this.addLog(ym.label, "里程碑达成：胜利号空间站入轨！", "good");
      } else if (mid === "p2_buran_test") {
        s.milestones.buranFlown = true;
        s.prestige = Math.min(100, s.prestige + 18);
        s.military = Math.min(100, s.military + 8);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【里程碑】白色巨鸟“暴风雪号”联合试飞圆满着陆！声望 +18，载人容量升至 4 人座！" });
        this.addLog(ym.label, "暴风雪号试飞成功！载人乘组升至 4 人。", "good");
      } else if (mid === "p2_venera") {
        s.milestones.veneraDone = true;
        s.totalSciLaunches += 1;
        s.prestige = Math.min(100, s.prestige + 10);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【深空里程碑】金星-13/14传回地狱行星彩色全景照！声望 +10，科研拨款 +40 万卢布/月。" });
        this.addLog(ym.label, "金星表面全景传图成功！科研拨款永久提升。", "good");
      } else if (mid === "p2_mars_sun") {
        s.milestones.deepProbeDone = true;
        s.totalSciLaunches += 1;
        s.prestige = Math.min(100, s.prestige + 12);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【深空里程碑】火星轨道器与绕日太阳探测器进入转移轨道！声望 +12，科研拨款 +40 万卢布/月。" });
        this.addLog(ym.label, "火星轨道器/绕日探测器升空！解锁后续载人绕火与海燕前置。", "good");
      } else if (mid === "p2_saturn") {
        s.milestones.saturnDone = true;
        s.totalSciLaunches += 1;
        s.prestige = Math.min(100, s.prestige + 12);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【深空里程碑】“土星”探测器发回壮丽的土星环近景照片！声望 +12，科研拨款 +40 万卢布/月。" });
        this.addLog(ym.label, "土星深空探测任务成功！", "good");
      } else if (mid === "p2_uranus") {
        s.milestones.uranusDone = true;
        s.totalSciLaunches += 1;
        s.prestige = Math.min(100, s.prestige + 14);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【深空里程碑】“天王星”冰巨星探测器飞掠目标传回珍贵数据！声望 +14，科研拨款 +50 万卢布/月。" });
        this.addLog(ym.label, "天王星深空探测任务成功！", "good");
      } else if (mid === "p2_neptune") {
        s.milestones.neptuneDone = true;
        s.totalSciLaunches += 1;
        s.prestige = Math.min(100, s.prestige + 16);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【深空里程碑】“海王星”探测器抵达太阳系边缘！声望 +16，科研拨款 +50 万卢布/月。" });
        this.addLog(ym.label, "海王星深空探测任务成功！", "good");
      } else if (mid === "p2_moon") {
        s.milestones.moonDone = true;
        s.prestige = Math.min(100, s.prestige + 20);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【世纪壮举】苏联宇航员将红旗插上月球表面！举世震撼，政治局声望 +20！" });
        this.addLog(ym.label, "载人登月圆满成功！", "good");
      } else if (mid === "p2_mars_orbit") {
        s.milestones.marsOrbitDone = true;
        s.prestige = Math.min(100, s.prestige + 22);
        pad.selectedMission = "p2_standby";
        reportItems.push({ good: true, text: "【世纪壮举】绕火飞船载人掠过火星上空安全返航！声望 +22，载人登火最后一扇门已打开！" });
        this.addLog(ym.label, "载人绕火星飞行成功！", "good");
      } else if (mid === "p2_asat") {
        s.totalMilLaunches += 1;
        s.milQuotaDoneThisYear += 1;
        s.military = Math.min(100, s.military + 10);
        s.sanctionLevel = Math.max(s.sanctionLevel, 2);
        s.funds = +(s.funds + 2.5).toFixed(1);
        reportItems.push({ good: true, text: "反卫星拦截实弹测试命中！军方好感 +10、补贴 +250 万卢布，但西方立即加码制裁。" });
        this.addLog(ym.label, "反卫星测试成功，军方大悦但西方制裁升级。", "pol");
      } else if (mid === "p2_ult_belobog") {
        reportItems.push({ good: true, text: "【终极胜利】“贝洛伯格”号商业空天飞机划破大气层圆满首航！全球商业订单雪片般飞向拜科努尔！" });
        return "ed3_stars_gold";
      } else if (mid === "p2_ult_mars_land") {
        reportItems.push({ good: true, text: "【终极胜利】“新边疆”号着陆舱稳稳降落火星红土！人类第一次将足迹留在另一颗行星之上！" });
        return "ed4_giant_leap";
      } else if (mid === "p2_ult_elevator") {
        reportItems.push({ good: true, text: "【终极奇迹】“星阶”太空电梯贯穿大气层合龙通电！人类从此告别化学火箭的重力囚笼！" });
        return "ed5_babel";
      } else if (mid === "p2_ult_petrel") {
        reportItems.push({ good: true, text: "【终极远征】“海燕”太阳光帆探测器展开金色帆面加速飞离太阳系！求知的火种永不止息！" });
        return "ed6_exploration";
      } else if (mid === "p2_ult_stegosaur") {
        reportItems.push({ good: true, text: "【终极威慑】“剑龙”天基武器星座完成全球轨位部署！一片钢铁天穹笼罩在地球上空！" });
        return "ed7_red_sky";
      }
    } else {
      s.launchFailures += 1;
      s.majorAccidents += 1;
      const penaltyMult =
        (s.mIndex >= 62 && s.mIndex <= 74 ? 2 : 1) *
        (s.mIndex <= s.chernobylRiskUntilM ? 1.5 : 1);
      pad.rel = Math.max(20, pad.rel - 16);
      pad.lockMonths = 3;
      const pLoss = Math.round(12 * penaltyMult);
      s.prestige = Math.max(0, s.prestige - pLoss);

      if (m.isCommercial) {
        const payText = this.applyForexPenalty(5.0);
        reportItems.push({ good: false, text: `200号工位【${m.name}】爆炸坠毁！${payText}，声望 -${pLoss}，工位停飞抢修 3 个月！` });
        this.addLog(ym.label, `200号商业任务失败：${payText}，封锁 3 月。`, "bad");
      } else {
        s.funds = +(s.funds - 3.5).toFixed(1);
        reportItems.push({ good: false, text: `200号重型工位【${m.name}】推进故障坠毁（${successProb.toFixed(0)}%概率）！事故罚款 -350 万卢布，声望 -${pLoss}，工位停飞抢修 3 个月！` });
        this.addLog(ym.label, `200号工位任务【${m.name}】坠毁！罚款 -350 万卢布，声望 -${pLoss}，封锁 3 月。`, "bad");
      }
    }
    return null;
  },

  resolveUltSlot(reportItems, ym) {
    const s = this.state;
    const ult = s.pads.ult;
    if (ult.lockMonths > 0) {
      ult.lockMonths -= 1;
      reportItems.push({ good: false, text: "0号终极工程发射槽仍在清理检修中。" });
      return null;
    }

    const mid = ult.selectedMission;
    if (!mid || mid === "ult_none") return null;

    const m = DATA.ULT_MISSIONS.find((x) => x.id === mid);
    if (!m) return null;

    const mods = this.getTechLaunchModifiers("pad2", false);
    let successProb = 100;
    if (!m.guaranteedSuccess) {
      successProb = s.pads.pad2.rel + 5 + mods.probAdd - s.hiddenDefect;
      if (mid === "p2_ult_mars_land") successProb -= 6;
      if (mid === "p2_ult_petrel") successProb -= 3;
      successProb = Math.max(28, Math.min(97, successProb));
    }

    const isSuccess = m.guaranteedSuccess ? true : Math.random() * 100 < successProb;
    if (isSuccess) {
      s.launchSuccesses += 1;
      if (mid === "p2_ult_belobog") {
        reportItems.push({ good: true, text: "【终极胜利】“贝洛伯格”号商业空天飞机划破大气层圆满首航！全球商业订单雪片般飞向拜科努尔！" });
        return "ed3_stars_gold";
      } else if (mid === "p2_ult_mars_land") {
        reportItems.push({ good: true, text: "【终极胜利】“新边疆”号着陆舱稳稳降落火星红土！人类第一次将足迹留在另一颗行星之上！" });
        return "ed4_giant_leap";
      } else if (mid === "p2_ult_elevator") {
        reportItems.push({ good: true, text: "【终极奇迹】“星阶”太空电梯贯穿大气层合龙通电！人类从此告别化学火箭的重力囚笼！" });
        return "ed5_babel";
      } else if (mid === "p2_ult_petrel") {
        reportItems.push({ good: true, text: "【终极远征】“海燕”太阳光帆探测器展开金色帆面加速飞离太阳系！求知的火种永不止息！" });
        return "ed6_exploration";
      } else if (mid === "p2_ult_stegosaur") {
        reportItems.push({ good: true, text: "【终极威慑】“剑龙”天基武器星座完成全球轨位部署！一片钢铁天穹笼罩在地球上空！" });
        return "ed7_red_sky";
      }
    } else {
      s.launchFailures += 1;
      s.majorAccidents += 1;
      const penaltyMult =
        (s.mIndex >= 62 && s.mIndex <= 74 ? 2 : 1) *
        (s.mIndex <= s.chernobylRiskUntilM ? 1.5 : 1);
      const pLoss = Math.round(14 * penaltyMult);
      s.prestige = Math.max(0, s.prestige - pLoss);
      ult.selectedMission = "ult_none";
      ult.lockMonths = 2;

      if (m.isCommercial) {
        const payText = this.applyForexPenalty(5.0);
        reportItems.push({ good: false, text: `终极工程【${m.name}】试飞失败！${payText}，声望 -${pLoss}，终极槽冷却 2 个月。` });
      } else {
        s.funds = +(s.funds - 4.0).toFixed(1);
        reportItems.push({ good: false, text: `终极工程【${m.name}】发射遭遇故障（${successProb.toFixed(0)}%概率）！罚款 -400 万卢布，声望 -${pLoss}，终极槽冷却 2 个月。` });
      }
      this.addLog(ym.label, `终极工程【${m.name}】遗憾失利，声望 -${pLoss}。`, "bad");
    }
    return null;
  },

  // 1979–1991 全历史时间线事件调度
  checkAndTriggerMonthEvent() {
    const s = this.state;
    const { year, month, fullLabel } = this.getYearMonth();
    const key = `${year}_${String(month).padStart(2, "0")}`;

    const eventMap = {
      "1979_04": this.evt_1979_04_Soyuz33,
      "1979_12": this.evt_1979_12_Afghanistan,
      "1980_06": this.evt_1980_06_SoyuzT,
      "1980_07": this.evt_1980_07_Olympics,
      "1981_04": this.evt_1981_04_Columbia,
      "1981_10": this.evt_1981_10_Venera13,
      "1982_04": this.evt_1982_04_Salyut7Window,
      "1982_11": this.evt_1982_11_Andropov,
      "1983_03": this.evt_1983_03_SDI,
      "1983_09": this.evt_1983_09_SoyuzT10Fire,
      "1984_02": this.evt_1984_02_Chernenko,
      "1985_02": this.evt_1985_02_Salyut7Freeze,
      "1985_03": this.evt_1985_03_Gorbachev,
      "1986_04": this.evt_1986_04_Chernobyl,
      "1986_10": this.evt_1986_10_Reykjavik,
      "1988_05": this.evt_1988_05_AfghanWithdrawStart,
      "1989_02": this.evt_1989_02_AfghanWithdrawDone,
      "1989_11": this.evt_1989_11_BerlinWall
    };

    if (eventMap[key]) {
      const ev = eventMap[key].call(this);
      s.pendingEvent = ev;
      UI.openEventModal(ev, fullLabel);
    }
  },

  evt_1979_04_Soyuz33() {
    return {
      code: "КПСС-79-04",
      title: "联盟-33 号飞船遇险：主发动机故障",
      history: "1979 年 4 月，搭载保加利亚宇航员的联盟-33 号主发动机失效，被迫靠备用发动机紧急返回。",
      desc: "保加利亚国际合作飞行险些酿成悲剧，莫斯科与索非亚都在盯着你的定性。你打算如何处置？",
      choices: [
        {
          title: "A. 公开承认故障并全面停飞检修（坦诚止损）",
          effect: "政治声望 -5，1号工位停飞 2 个月，彻底排查批次隐患（1号工位可靠度 +8%）。",
          apply: (s) => {
            s.prestige = Math.max(0, s.prestige - 5);
            s.pads.pad1.lockMonths = 2;
            s.pads.pad1.rel = Math.min(95, s.pads.pad1.rel + 8);
            this.addLog("1979.04", "主动停飞检修联盟发动机 2 月，虽掉声望但消除了批次隐患。", "pol");
          }
        },
        {
          title: "B. 压下事故消息，强撑按正常测试上报（暗账操作）",
          effect: "不误工期且微增应急资金 +200 万卢布，但记入【暗账 +1】并埋下【隐藏故障率 +5%】！",
          apply: (s) => {
            s.funds = +(s.funds + 2.0).toFixed(1);
            s.darkLedger += 1;
            s.hiddenDefect += 5;
            this.addLog("1979.04", "【暗账】压下联盟-33号险情，表面风光但隐患暗藏。", "bad");
          }
        }
      ]
    };
  },

  evt_1979_12_Afghanistan() {
    return {
      code: "МО-79-12",
      title: "苏军进入阿富汗：美苏“缓和”终结",
      history: "1979 年 12 月苏军进入阿富汗，西方立即启动制裁，商业渠道开始萎缩。",
      desc: "西方商业卫星订单与外汇渠道萎缩 20%，国防部要求上调明年卫星发射指标。你选择：",
      choices: [
        {
          title: "A. 顺应国防部要求，承接军方扩张配额",
          effect: "西方制裁启动（商业外汇 -20%）；军方好感 +12，立即获拨 +500 万卢布，年度军方指标升至 2 次/年。",
          apply: (s) => {
            s.sanctionLevel = Math.max(s.sanctionLevel, 1);
            s.military = Math.min(100, s.military + 12);
            s.funds = +(s.funds + 5.0).toFixed(1);
            s.milQuotaTarget = Math.max(s.milQuotaTarget, 2);
            this.addLog("1979.12", "阿富汗危机爆发，你倒向军方换取资金，军方指标升至 2 次/年。", "pol");
          }
        },
        {
          title: "B. 顶住军方压力，守住民用与基础研发路线",
          effect: "西方制裁启动（商业外汇 -20%）；军方好感 -6，政治声望 +4，保持 1 次/年指标。",
          apply: (s) => {
            s.sanctionLevel = Math.max(s.sanctionLevel, 1);
            s.military = Math.max(0, s.military - 6);
            s.prestige = Math.min(100, s.prestige + 4);
            this.addLog("1979.12", "阿富汗危机导致商业收益缩水 20%，你勉强保住了民用工位自由。", "pol");
          }
        }
      ]
    };
  },

  evt_1980_06_SoyuzT() {
    const hasSoyuzT = !!this.state.techDone.B_SOYUZ_T;
    return {
      code: "ОКБ-80-06",
      title: "技术节点：联盟-T 型载人飞船首飞窗口",
      history: "1980 年 6 月改进型三座“联盟-T”正式首飞，极大改善了交会对接稳定性与多人协同能力。",
      desc: hasSoyuzT
        ? "你已提前完成【联盟飞船换代】定型！这次完美的首飞验证让总设计师局上下士气大振。"
        : "总设计师局提出加快【联盟飞船换代（联盟-T）】的联合攻关，你是否趁势调拨资源推进？",
      choices: [
        {
          title: hasSoyuzT ? "接受总设计师局祝贺：巩固 1 号工位可靠性" : "A. 抽调技术骨干加速【联盟飞船换代】",
          effect: hasSoyuzT
            ? "政治声望 +5，1号工位可靠度 +4%。"
            : "若未完成则直接为【联盟飞船换代】增加 +2.0 月研发进度（若未立项则自动写入进度）。",
          apply: (s) => {
            if (s.techDone.B_SOYUZ_T) {
              s.prestige = Math.min(100, s.prestige + 5);
              s.pads.pad1.rel = Math.min(95, s.pads.pad1.rel + 4);
              this.addLog("1980.06", "联盟-T 首飞圆满验证，声望 +5，1号工位更稳健。", "good");
            } else {
              s.techProgress.B_SOYUZ_T = (s.techProgress.B_SOYUZ_T || 0) + 2.0;
              if (!s.activeTechs.includes("B_SOYUZ_T") && s.activeTechs.length < 2) {
                s.activeTechs.push("B_SOYUZ_T");
              }
              this.checkTechCompletion();
              this.addLog("1980.06", "借联盟-T首飞窗口推动换代研发进度 +2.0 月。", "good");
            }
          }
        }
      ]
    };
  },

  evt_1980_07_Olympics() {
    return {
      code: "ЦК-80-07",
      title: "莫斯科奥运会开幕：政治献礼窗口",
      history: "1980 年 7 月莫斯科夏季奥运会开幕（遭西方抵制），苏共中央急需从太空传来振奋人心的国际合作捷报。",
      desc: "在 7–8 月奥运窗口期内，若 1 号工位成功完成 1 次“空间站载人驻留”（带国际宇航员更佳），声望翻倍并获额外奖金 +400 万卢布；若 8 月底仍未完成，明年起拨款基数 -12%！",
      choices: [
        {
          title: "遵照指示：立即在 1 号工位调度奥运献礼载人飞行",
          effect: "开启 1980 年 7–8 月限时献礼任务（若1号工位未锁定将自动预选载人任务）。",
          apply: (s) => {
            s.olympicsGoalActive = true;
            if (s.pads.pad1.lockMonths === 0) {
              s.pads.pad1.selectedMission = "p1_soyuz_station";
            }
            this.addLog("1980.07", "接到莫斯科奥运献礼命令：须在 8 月底前完成载人空间站对接！", "pol");
          }
        }
      ]
    };
  },

  evt_1981_04_Columbia() {
    return {
      code: "ПОЛИТБЮРО-81",
      title: "美国“哥伦比亚号”航天飞机首飞：路线逼宫",
      history: "1981 年 4 月 12 日哥伦比亚号升空。克里姆林宫极度焦虑，认为苏联必须立刻作出不甘示弱的技术回应。",
      desc: "克里姆林宫打来质询电话，催促拜科努尔加快“能源号 / 暴风雪号”体系推进，否则就得给出明确的时间表：",
      choices: [
        {
          title: "A. 顺应高层意志：注入专项攻关加速能源/暴风雪基础链",
          effect: "声望 +6；为当前未完成的【能源号】或【暴风雪号】或【工艺改良2】追加 +2.0 月进度（资金 -200 万卢布）。",
          apply: (s) => {
            s.prestige = Math.min(100, s.prestige + 6);
            s.funds = +(s.funds - 2.0).toFixed(1);
            const target = ["B_BURAN", "B_ENERGIA", "B_CRAFT2", "B_ENG1"].find((id) => !s.techDone[id]);
            if (target) {
              s.techProgress[target] = (s.techProgress[target] || 0) + 2.0;
              this.checkTechCompletion();
              this.addLog("1981.04", `响应哥伦比亚号冲击，专项推进【${DATA.TECHS[target].name}】+2.0 月！`, "pol");
            }
          }
        },
        {
          title: "B. 立下 1984 年底军令状：誓言拿出一项震撼性重型/深空/空间站成果",
          effect: "暂缓即时烧钱压力（声望 +4），但 1984 年 12 月前须完成能源号/和平号/暴风雪试飞/火日探测器之一。",
          apply: (s) => {
            s.prestige = Math.min(100, s.prestige + 4);
            s.columbiaPromise1984 = true;
            this.addLog("1981.04", "立下 1984 年底战略承诺暂缓了政治局催逼。", "pol");
          }
        },
        {
          title: "C. 用夸大其词的“秘密验证进展顺利”简报糊弄过关（暗账操作）",
          effect: "不花钱且过关，但记入【暗账 +2】！",
          apply: (s) => {
            s.darkLedger += 2;
            this.addLog("1981.04", "【暗账】靠虚夸的进度简报暂时骗过了政治局。", "bad");
          }
        }
      ]
    };
  },

  evt_1981_10_Venera13() {
    const done = !!this.state.milestones.veneraDone;
    return {
      code: "АН-СССР-81",
      title: "金星-13 号行星发射窗口开启",
      history: "1981 年 10 月金星探测发射窗口打开（历史上金星-13 于 1982 年 3 月传回首张金星彩色全景图），是极佳的低成本科学政绩。",
      desc: done
        ? "你早已先行抢下金星着陆伟业，苏联科学院对拜科努尔的深空节奏赞不绝口！"
        : "科学院急切希望利用本次低成本高回报窗口推进金星着陆器。你的决定是？",
      choices: [
        {
          title: done ? "巩固深空测控成果，领取科研表彰" : "A. 调拨小额预研经费支持【金星大气与耐高温着陆器】",
          effect: done
            ? "政治声望 +5，外汇 +100 万美元。"
            : "花费资金 -100 万卢布，为【金星大气与耐高温着陆器】直接加速 +2.0 月（若已解锁可直接去200号台发射）。",
          apply: (s) => {
            if (done) {
              s.prestige = Math.min(100, s.prestige + 5);
              s.forex = +(s.forex + 1.0).toFixed(1);
              this.addLog("1981.10", "金星全景传图余晖仍在，获科学院额外嘉奖。", "good");
            } else {
              s.funds = +(s.funds - 1.0).toFixed(1);
              if (!s.techDone.D_VENERA) {
                s.techProgress.D_VENERA = (s.techProgress.D_VENERA || 0) + 2.0;
                this.checkTechCompletion();
              } else {
                s.prestige = Math.min(100, s.prestige + 3);
              }
              this.addLog("1981.10", "把握金星发射窗口，推进金星着陆器科研攻关。", "good");
            }
          }
        },
        {
          title: "B. 婉拒窗口，把资金留给既定运载与空间站项目",
          effect: "无花费，无额外加成。",
          apply: () => {
            this.addLog("1981.10", "放弃本轮金星专项拨款，按原计划稳步推进。", "normal");
          }
        }
      ]
    };
  },

  evt_1982_04_Salyut7Window() {
    const hasS7 = !!this.state.techDone.B_SALYUT7;
    return {
      code: "ЦУП-82-04",
      title: "空间站换代契机：“礼炮 7 号”级轨道窗口",
      history: "1982 年 4 月礼炮 7 号发射入轨，接替老化的礼炮 6 号，开启长期驻留与空间站材料实验创收时代。",
      desc: hasS7
        ? "【礼炮 7 号级核心舱】技术已准备就绪！高层特批一笔核心舱发射辅助经费，鼓励你尽快送入轨道。"
        : "礼炮 6 号日渐老化，国家鼓励加快【多对接口核心舱（礼炮 7 号级）】研发与接替。",
      choices: [
        {
          title: hasS7 ? "领取核心舱专项补贴，准备在 200 号工位发射" : "抽调精干团队加速礼炮 7 号级研发",
          effect: hasS7
            ? "资金 +250 万卢布（专项用于核心舱入轨）。"
            : "【多对接口核心舱（礼炮 7 号级）】研发进度 +2.0 月，政治声望 +2。",
          apply: (s) => {
            if (s.techDone.B_SALYUT7) {
              s.funds = +(s.funds + 2.5).toFixed(1);
              this.addLog("1982.04", "获批礼炮7号发射专项补助 +250 万卢布。", "good");
            } else {
              s.techProgress.B_SALYUT7 = (s.techProgress.B_SALYUT7 || 0) + 2.0;
              s.prestige = Math.min(100, s.prestige + 2);
              this.checkTechCompletion();
              this.addLog("1982.04", "空间站换代提速，礼炮7号级研发进度 +2.0 月。", "good");
            }
          }
        }
      ]
    };
  },

  evt_1982_11_Andropov() {
    const s = this.state;
    s.andropovEra = true;
    const debt = s.darkLedger;

    let auditMsg = "";
    if (debt === 0) {
      auditMsg = "【特别审计结论：账目清白】克格勃查阅了你过去近四年的全部月度台账，未发现任何虚报、瞒报或挪用。安德罗波夫称赞拜科努尔是“罕见的实干单位”。";
    } else if (debt <= 2) {
      auditMsg = `【特别审计警告：查出 ${debt} 笔违规账目】工作组查出你曾挪用维护费或虚报进度。因尚有实绩暂免撤职，但必须全额退赔并停飞检讨！`;
    } else {
      auditMsg = `【重大贪腐与造假清算：累计 ${debt} 笔暗账铁证如山】调查组在发射台档案柜里翻出了成捆涂改的试车曲线与隐瞒的事故报告！两辆黑色伏尔加停在了指挥大楼门口……`;
    }

    return {
      code: "КГБ-АУДИТ-82",
      title: "历史大转折：勃列日涅夫逝世，安德罗波夫上台",
      history: "1982 年 11 月勃列日涅夫病逝，前克格勃主席安德罗波夫接任总书记，立即掀起严厉的反腐与整顿纪律风暴。",
      desc: `即日起彻底废除一切“暗账/虚报”潜规则！\n\n${auditMsg}`,
      choices: [
        {
          title: debt === 0 ? "坦然接受审计：以清白账本换取改革派信任" : debt <= 2 ? "签字认罚退赔：补齐资金窟窿保住乌纱" : "面对联合卷宗：接受组织最终裁决",
          effect:
            debt === 0
              ? "政治声望 +10，真实研发效率永久提升（+20%）！"
              : debt <= 2
                ? `立即罚款 -${fmtRub(debt * 4.5)}，声望 -${debt * 8}，1号工位停飞核查 3 个月。`
                : "暗账累累叠加重大违规，直接触发 ED1《直到大厦崩塌》！",
          apply: (st) => {
            if (debt === 0) {
              st.auditCleared = true;
              st.rdEfficiencyBonus += 0.2;
              st.prestige = Math.min(100, st.prestige + 10);
              st.hiddenDefect = 0;
              this.addLog("1982.11", "通过安德罗波夫特别审计！研发效率 +20%。", "good");
            } else if (debt <= 2) {
              st.funds = +(st.funds - debt * 4.5).toFixed(1);
              st.prestige = Math.max(0, st.prestige - debt * 8);
              st.pads.pad1.lockMonths = 3;
              st.hiddenDefect = 0;
              this.addLog("1982.11", `审计查出 ${debt} 笔暗账，遭重罚追缴并停飞 3 月。`, "bad");
            } else {
              this.addLog("1982.11", `审计清算：累计 ${debt} 笔暗账东窗事发！`, "bad");
              this.triggerEnding("ed1_collapse", true);
            }
          }
        }
      ]
    };
  },

  evt_1983_03_SDI() {
    return {
      code: "СОИ-83-03",
      title: "美国提出“星球大战计划”（SDI）：资源撕裂",
      history: "1983 年 3 月里根提出战略防御倡议（SDI），军方话语权暴涨，强行摊派反卫星与军用载荷，深空项目备受挤压。",
      desc: "总参谋部下达强硬指令，要求航天系统全面配合轨道军事化对抗：",
      choices: [
        {
          title: "A. 全盘接收军方摊派：大建反卫星与军事航天体系",
          effect: "军方好感 +16，每月获国防拨款 +140 万卢布；但年度军方指标升至 3 次/年，政治声望 -5。",
          apply: (s) => {
            s.sdiFullAccepted = true;
            s.milQuotaTarget = Math.max(s.milQuotaTarget, 3);
            s.military = Math.min(100, s.military + 16);
            s.prestige = Math.max(0, s.prestige - 5);
            this.addLog("1983.03", "全盘接收SDI军方摊派，军费充裕但深空民用空间大受挤压。", "pol");
          }
        },
        {
          title: "B. 咬牙讨价还价：坚持军民两用路线，保住深空预算",
          effect: "政治声望 -6，军方好感 -6，但守住了原有的科技研发自由度。",
          apply: (s) => {
            s.prestige = Math.max(0, s.prestige - 6);
            s.military = Math.max(0, s.military - 6);
            this.addLog("1983.03", "顶住SDI军方高压，保住了民用与深空探索规划。", "pol");
          }
        }
      ]
    };
  },

  evt_1983_09_SoyuzT10Fire() {
    const pad1Rel = this.state.pads.pad1.rel;
    const safeEscape = pad1Rel >= 72;
    return {
      code: "ЧП-83-09",
      title: "生死两秒：联盟 T-10-1 发射台大火！",
      history: "1983 年 9 月 26 日，联盟火箭在发射台点火前燃料泄漏起火，逃逸塔在爆炸前两秒点火将两名宇航员弹射生还。",
      desc: safeEscape
        ? `1 号工位当前维护良好（可靠度 ${pad1Rel}% ≥ 72%）：当底部火球吞没箭体时，经过严格检修的固体逃逸塔在爆炸前 2 秒准时点火，奇迹般救下了全部宇航员！`
        : `【危机爆发】1 号工位长期带病运转（可靠度 ${pad1Rel}% < 72%）：逃逸塔触发信号出现致命延迟，发射台引发特大爆炸事故！`,
      choices: [
        {
          title: safeEscape ? "紧急封锁灭火：庆幸逃逸系统救回英雄乘组" : "承受灾难后果：组织废墟抢险与全国调查",
          effect: safeEscape
            ? "1号工位轻损停飞 1 个月、可靠度 -8%，但英雄生还令政治声望 +6！"
            : "重大事故 +1，1号工位重损停飞 3 个月、可靠度 -18%，调查罚款 -4.0，政治声望 -15！",
          apply: (s) => {
            if (safeEscape) {
              s.pads.pad1.lockMonths = 1;
              s.pads.pad1.rel = Math.max(40, s.pads.pad1.rel - 8);
              s.prestige = Math.min(100, s.prestige + 6);
              this.addLog("1983.09", "联盟 T-10-1 发射台起火！幸亏逃逸塔维护到位救下全员，声望 +6！", "good");
            } else {
              s.majorAccidents += 1;
              s.pads.pad1.lockMonths = 3;
              s.pads.pad1.rel = Math.max(28, s.pads.pad1.rel - 18);
              s.funds = +(s.funds - 4.0).toFixed(1);
              s.prestige = Math.max(0, s.prestige - 15);
              this.addLog("1983.09", "特大灾难！联盟 T-10-1 逃逸系统失灵引发爆炸，罚款 -4.0，声望 -15！", "bad");
            }
          }
        }
      ]
    };
  },

  evt_1984_02_Chernenko() {
    return {
      code: "ЦК-84-02",
      title: "安德罗波夫逝世，契尔年科上台：求稳之年",
      history: "1984 年 2 月契尔年科接任总书记，改革暂缓，老人政治短暂回潮，高层核心诉求转为“求稳、不出事”。",
      desc: "未来一年（1984.02–1985.02）高层唯一要求就是安全稳定——在此期间任何发射失败的政治惩罚翻倍！",
      choices: [
        {
          title: "遵照指示：严格把关发射可靠度，平安度过求稳期",
          effect: "1984.02–1985.02 期间发射失败惩罚 ×2。",
          apply: () => {
            this.addLog("1984.02", "契尔年科上台，进入高敏求稳期（失败惩罚 ×2）。", "pol");
          }
        }
      ]
    };
  },

  evt_1985_02_Salyut7Freeze() {
    const stName = this.state.station.name;
    return {
      code: "ЦУП-SOS-85",
      title: `硬核救援：【${stName}】彻底失联并冻结！`,
      history: "1985 年 2 月礼炮 7 号电源故障彻底失联冻僵，贾尼别科夫与萨维内赫靠激光测距手动盲接救活了空间站。",
      desc: `轨道上的【${stName}】电力归零、在零下严寒中无序翻滚！如果放弃抢险，空间站将彻底沦为太空垃圾。你是否授权老派试飞员执行绝境手动对接？`,
      choices: [
        {
          title: "A. 派出老派王牌乘组手动追踪、盲接通电抢修！",
          effect: "花费调度资金 -220 万卢布，空间站健康度恢复至 78%（解除坠毁危机），政治声望暴涨 +12！",
          apply: (s) => {
            s.funds = +(s.funds - 2.2).toFixed(1);
            s.station.health = 78;
            s.station.deorbited = false;
            s.prestige = Math.min(100, s.prestige + 12);
            this.addLog("1985.02", `史诗级硬核救援！老派航天员手动救活了冻僵的【${s.station.name}】，声望 +12！`, "good");
          }
        },
        {
          title: "B. 风险太高不敢担责，放弃派人仅靠地面盲发指令",
          effect: "不花钱，但空间站健康度剧降 -30%，政治声望 -10。",
          apply: (s) => {
            s.station.health = Math.max(0, s.station.health - 30);
            if (s.station.health === 0) s.station.deorbited = true;
            s.prestige = Math.max(0, s.prestige - 10);
            this.addLog("1985.02", "放弃硬核盲接抢险，空间站冰封恶化，声望 -10。", "bad");
          }
        }
      ]
    };
  },

  evt_1985_03_Gorbachev() {
    return {
      code: "КПСС-85-03",
      title: "新时代开启：契尔年科逝世，戈尔巴乔夫上台",
      history: "1985 年 3 月戈尔巴乔夫出任苏共中央总书记，提出“加速发展战略”与“公开性”，财务与审批进一步透明化。",
      desc: "克里姆林宫迎来新一代领导人！新政鼓励科技加速突破，同时对外汇和自负盈亏能力提出更高期待。",
      choices: [
        {
          title: "拥抱“加速发展战略”：优化总设计师局科研流程",
          effect: "全科技研发效率永久再 +10%（总加成与安德罗波夫叠加），政治声望 +4。",
          apply: (s) => {
            s.rdEfficiencyBonus = +(s.rdEfficiencyBonus + 0.1).toFixed(2);
            s.prestige = Math.min(100, s.prestige + 4);
            this.addLog("1985.03", "戈尔巴乔夫上台开启加速战略：科研效率再 +10%！", "pol");
          }
        }
      ]
    };
  },

  evt_1986_04_Chernobyl() {
    return {
      code: "СМ-86-04",
      title: "切尔诺贝利核电站事故：国家级财政黑洞",
      history: "1986 年 4 月切尔诺贝利核泄漏震惊世界，苏联举国调集天文数字资金善后，同时全社会对“高风险工程”极度敏感。",
      desc: "国家预算被救灾与封堆工程剧烈抽血！本月起航天基础拨款永久下调 18%，且未来一年内任何载人或重型事故将招致 1.5 倍政治震怒！",
      choices: [
        {
          title: "A. 咬牙捐出 300 万卢布机动资金支援乌克兰救灾抢险",
          effect: "基础拨款降为原来的 82%；机动资金 -300 万卢布，政治声望 +8，未来 12 个月高风险事故惩罚×1.5。",
          apply: (s) => {
            s.quotaMultiplier = +(s.quotaMultiplier * 0.82).toFixed(2);
            s.funds = +(s.funds - 3.0).toFixed(1);
            s.prestige = Math.min(100, s.prestige + 8);
            s.chernobylRiskUntilM = s.mIndex + 12;
            this.addLog("1986.04", "切尔诺贝利核灾抽血全国预算(-18%)，你捐出 300 万卢布救灾获声望 +8。", "pol");
          }
        },
        {
          title: "B. 捂紧自家钱包保项目，仅服从中央统一扣减",
          effect: "基础拨款降为原来的 82%；政治声望 -5，未来 12 个月高风险事故惩罚×1.5。",
          apply: (s) => {
            s.quotaMultiplier = +(s.quotaMultiplier * 0.82).toFixed(2);
            s.prestige = Math.max(0, s.prestige - 5);
            s.chernobylRiskUntilM = s.mIndex + 12;
            this.addLog("1986.04", "切尔诺贝利核灾导致拨款大砍 18%，基地财政骤紧。", "bad");
          }
        }
      ]
    };
  },

  evt_1986_10_Reykjavik() {
    return {
      code: "МИД-86-10",
      title: "雷克雅未克美苏峰会：裁军与缓和的微光",
      history: "1986 年 10 月戈尔巴乔夫与里根在冰岛举行历史性会晤，军备竞赛高压出现一丝松动，国际合作露出缝隙。",
      desc: "军方强制发射压力有所缓和，外部商业卫星与联合科学合作环境略微回暖：",
      choices: [
        {
          title: "抓住缓和缝隙：重启国际商业发射接洽并调低军方指标",
          effect: "年度军方必保指标 -1 次（最低 1 次）；若未因“极地五号”彻底锁死商业，制裁等级降 1 级！",
          apply: (s) => {
            s.milQuotaTarget = Math.max(1, s.milQuotaTarget - 1);
            if (!s.commercialFrozen && s.sanctionLevel > 0) {
              s.sanctionLevel = Math.max(0, s.sanctionLevel - 1);
            }
            s.prestige = Math.min(100, s.prestige + 4);
            this.addLog("1986.10", "雷克雅未克峰会带来短暂缓和：军方指标放宽，商业渠道回暖。", "good");
          }
        }
      ]
    };
  },

  evt_1988_05_AfghanWithdrawStart() {
    return {
      code: "МИД-88-05",
      title: "苏军开始从阿富汗撤军：国际合作回温",
      history: "1988 年 5 月苏军正式启动阿富汗撤军，长达九年的冷战冰封显著融化，欧美科研与商业客户开始试探回归。",
      desc: "外交环境大幅改善！只要你的军事项目没有把西方彻底吓跑，欧美商业发射与国际客座订单正在回归：",
      choices: [
        {
          title: "敞开怀抱：积极对接欧美科研与商业载荷客户",
          effect: "只要未研发“极地五号”，商业与国际客座外汇收益永久 +25%！同时基础拨款微增 +5%（撤军减负）。",
          apply: (s) => {
            s.westernRebound1988 = true;
            s.quotaMultiplier = +(s.quotaMultiplier * 1.05).toFixed(2);
            if (s.sanctionLevel === 1) s.sanctionLevel = 0;
            this.addLog("1988.05", "阿富汗撤军开启外交回暖，商业与国际合作创汇提升 +25%！", "good");
          }
        }
      ]
    };
  },

  evt_1989_02_AfghanWithdrawDone() {
    return {
      code: "МО-89-02",
      title: "阿富汗撤军完成：军工路线大失血",
      history: "1989 年 2 月最后一支苏军撤离阿富汗，苏联国防预算迅速收缩，军工复合体订单大滑坡。",
      desc: "国防部通告：大规模削减航天军工订货与补贴！过去依赖军事补贴续命的路线将遭遇严重失血：",
      choices: [
        {
          title: "面对现实：接受军工补贴腰斩与预算收缩",
          effect: "所有军事航天固定补贴与 SDI 军工附加拨款永久减半！军方年度指标降至 1 次/年。",
          apply: (s) => {
            s.afghanWithdrawal1989 = true;
            s.milQuotaTarget = 1;
            this.addLog("1989.02", "撤军完成引发军费大收缩：一切军事补贴永久减半！", "pol");
          }
        }
      ]
    };
  },

  evt_1989_11_BerlinWall() {
    return {
      code: "ЭКОН-89-11",
      title: "柏林墙倒塌 / 东欧剧变：卢布购买力崩塌",
      history: "1989 年 11 月东欧剧变与经互会瓦解，苏联国内物资匮乏、恶性通胀爆发，传统拨款迅速变成废纸。",
      desc: "最后的两年（1989.11–1991.12）开始了！由于物资供应链断裂与卢布贬值，所有基地维持费与火箭制造成本全线上涨 25%，固定维持再涨 +140 万卢布/月！",
      choices: [
        {
          title: "咬紧牙关：动用外汇储备与商业创收熬过最后两年！",
          effect: "维持与发射成本系数 ×1.25，月度通胀 +140 万卢布（靠基础工艺减耗与外汇结汇撑到终极目标！）。",
          apply: (s) => {
            s.costInflationMult = 1.25;
            s.inflationExtra = +(s.inflationExtra + 1.4).toFixed(2);
            this.addLog("1989.11", "东欧剧变爆发！材料与维持成本暴涨 25%，卢布急剧贬值！", "bad");
          }
        }
      ]
    };
  },

  // 1991.12 苏联解体 · 非终极科技线兜底结算（ED1 / ED2）
  evaluateFinalEnding1991() {
    const s = this.state;
    if (s.funds < -3 || s.prestige < 25 || s.majorAccidents >= 5 || (s.darkLedger >= 2 && s.majorAccidents >= 2)) {
      this.triggerEnding("ed1_collapse", false);
      return;
    }
    this.triggerEnding("ed2_end_history", false);
  },

  triggerEnding(endingId, early) {
    const s = this.state;
    s.ended = true;
    UI.unlockStamp(endingId);
    UI.openEndingModal(endingId, early);
    UI.renderAll();
  },

  confirmRestart() {
    if (confirm("确定放弃当前进度，重返 1979 年 1 月重新执掌拜科努尔吗？")) {
      this.startNewGame();
    }
  },

  addLog(ymLabel, text, type = "normal") {
    this.state.logs.unshift({ q: ymLabel, text, type });
    if (this.state.logs.length > 60) this.state.logs.pop();
  }
};

// UI 渲染与弹窗控制层
const UI = {
  reportCallback: null,

  getUnlockedStamps() {
    try {
      return JSON.parse(localStorage.getItem(STAMP_STORAGE_KEY) || "[]");
    } catch {
      return [];
    }
  },

  unlockStamp(id) {
    const cur = this.getUnlockedStamps();
    if (!cur.includes(id)) {
      cur.push(id);
      localStorage.setItem(STAMP_STORAGE_KEY, JSON.stringify(cur));
    }
  },

  clearStamps() {
    if (confirm("确定清空本地保存的 7 枚历史结局印章吗？")) {
      localStorage.removeItem(STAMP_STORAGE_KEY);
      this.renderStampsModal();
      this.renderStampBadges();
    }
  },

  renderStampBadges() {
    const count = this.getUnlockedStamps().length;
    const topEl = document.getElementById("stamp-count");
    if (topEl) topEl.textContent = count;
    const startEl = document.getElementById("start-stamp-count");
    if (startEl) startEl.textContent = count;
  },

  renderAll() {
    this.renderTopBar();
    this.renderSideNav();
    this.renderAlertBanner();
    this.renderLedger();
    this.renderStation();
    this.renderBureauActions();
    this.renderMilestones();
    this.renderPads();
    this.renderCosmonauts();
    this.renderTechTree();
    this.renderLogs();
    this.renderCommitBar();
  },

  renderSideNav() {
    const s = Game.state;
    const f = Game.calcFiscalBreakdown();
    const isHub = !s.activeView || s.activeView === "hub";
    const views = ["pad", "rd", "finance"];

    const hubEl = document.getElementById("view-hub");
    const deptWsEl = document.getElementById("dept-workspace");
    if (hubEl) hubEl.classList.toggle("hidden", !isHub);
    if (deptWsEl) deptWsEl.classList.toggle("hidden", isHub);

    views.forEach((v) => {
      const btn = document.getElementById(`nav-btn-${v}`);
      const pane = document.getElementById(`view-${v}`);
      const isActive = s.activeView === v;
      if (btn) btn.classList.toggle("active", isActive);
      if (pane) pane.classList.toggle("hidden", !isActive);
    });

    const locked = s.pads.pad1.lockMonths > 0 || s.pads.pad2.lockMonths > 0;
    const padText = locked
      ? `停飞:${s.pads.pad1.lockMonths}月/${s.pads.pad2.lockMonths}月`
      : `1号 ${s.pads.pad1.rel}% · 200号 ${s.pads.pad2.rel}%`;
    const padWarn = locked || s.station.health < 35;

    const doneCnt = Object.keys(s.techDone).length;
    const rdText = `在研 ${s.activeTechs.length}/2 · ${doneCnt}/39`;
    const rdWarn = s.activeTechs.length === 0;

    const finText = `净 ${fmtRub(f.fixedNet, false, true)}/月 · 暗账 ${s.darkLedger}`;
    const finWarn = s.funds < 2 || f.projectedEndFunds < 0;

    const padBadge = document.getElementById("badge-nav-pad");
    if (padBadge) {
      padBadge.textContent = padText;
      padBadge.className = `dept-badge ${padWarn ? "warn" : ""}`;
    }
    const hubPadBadge = document.getElementById("hub-badge-pad");
    if (hubPadBadge) {
      hubPadBadge.textContent = padText;
      hubPadBadge.className = `building-status ${padWarn ? "warn" : ""}`;
    }

    const rdBadge = document.getElementById("badge-nav-rd");
    if (rdBadge) {
      rdBadge.textContent = rdText;
      rdBadge.className = `dept-badge ${rdWarn ? "warn" : ""}`;
    }
    const hubRdBadge = document.getElementById("hub-badge-rd");
    if (hubRdBadge) {
      hubRdBadge.textContent = rdText;
      hubRdBadge.className = `building-status ${rdWarn ? "warn" : ""}`;
    }

    const finBadge = document.getElementById("badge-nav-finance");
    if (finBadge) {
      finBadge.textContent = finText;
      finBadge.className = `dept-badge ${finWarn ? "warn" : ""}`;
    }
    const hubFinBadge = document.getElementById("hub-badge-finance");
    if (hubFinBadge) {
      hubFinBadge.textContent = finText;
      hubFinBadge.className = `building-status ${finWarn ? "warn" : ""}`;
    }
  },

  renderTopBar() {
    const s = Game.state;
    const ym = Game.getYearMonth();
    const fiscal = Game.calcFiscalBreakdown();

    document.getElementById("quarter-display").textContent = `${ym.fullLabel}（第 ${s.mIndex} / ${DATA.TOTAL_MONTHS} 月）`;
    document.getElementById("leader-era").textContent = Game.getEraLabel();

    const fundsEl = document.getElementById("val-funds");
    fundsEl.innerHTML = `${Math.round(s.funds * 100)} <small>万卢布</small>`;
    fundsEl.className = `metric-val ${s.funds < 0 ? "neg" : ""}`;
    document.getElementById("sub-net-flow").textContent = `固定净拨款: ${fmtRub(fiscal.fixedNet, true, true)}/月`;

    document.getElementById("val-forex").innerHTML = `${Math.round(s.forex * 100)} <small>万美元</small>`;
    let sanText = "外部环境: 缓和期正常";
    if (s.forexBlocked) sanText = "外部环境: 渔夫禁运(外汇锁死)";
    else if (s.commercialFrozen) sanText = "外部环境: 极地五号(商业停摆)";
    else if (s.sanctionLevel === 1) sanText = "外部环境: 阿富汗制裁 (-20%)";
    else if (s.sanctionLevel === 2) sanText = "外部环境: ASAT制裁 (-40%)";
    else if (s.sanctionLevel >= 3) sanText = "外部环境: 极地重裁 (-65%)";
    if (s.westernRebound1988 && !s.commercialFrozen && !s.forexBlocked) sanText += "·撤军回暖";
    document.getElementById("sub-sanction").textContent = sanText;

    document.getElementById("val-prestige").innerHTML = `${s.prestige} <small>/100</small>`;
    document.getElementById("bar-prestige").style.width = `${s.prestige}%`;

    document.getElementById("val-military").innerHTML = `${s.military} <small>/100</small>`;
    document.getElementById("sub-mil-quota").textContent = `本年军方指标: ${s.milQuotaDoneThisYear} / ${s.milQuotaTarget} 次`;

    document.getElementById("val-debt").innerHTML = `${s.darkLedger} <small>笔</small>`;
    document.getElementById("sub-audit-state").textContent = s.andropovEra
      ? s.auditCleared
        ? `监察: 清白 (研发+${Math.round(s.rdEfficiencyBonus * 100)}%)`
        : "监察: 严查封杀潜规则"
      : `隐藏故障风险: +${s.hiddenDefect}%`;

    this.renderStampBadges();
  },

  renderAlertBanner() {
    const s = Game.state;
    const ym = Game.getYearMonth();
    const banner = document.getElementById("alert-banner");
    const msgs = [];

    if (s.olympicsGoalActive && ym.year === 1980 && (ym.month === 7 || ym.month === 8)) {
      msgs.push("【限时政治任务】莫斯科奥运会献礼：8 月底前 1 号工位须完成“空间站载人驻留”对接，否则拨款 -12%！");
    }
    if (s.columbiaPromise1984) {
      msgs.push("【战略担保倒计时】需在 1984 年 12 月前完成暴风雪试飞/和平号/能源号/火日探测之一！");
    }
    if (s.mIndex >= 62 && s.mIndex <= 74) {
      msgs.push("【1984 契尔年科求稳期】任何发射失败政治惩罚 ×2，请严控工位可靠度！");
    }
    if (s.mIndex <= s.chernobylRiskUntilM) {
      msgs.push("【切尔诺贝利核灾后遗症】全国对高风险航天事故高度敏感，载人/重型失败惩罚 ×1.5！");
    }
    if (s.station.monthsSinceManned >= 2 && !s.station.deorbited) {
      msgs.push(`【高层关注】已连续 ${s.station.monthsSinceManned} 个月未执行载人驻留，连续 3 月停飞将遭政治局扣分问责！`);
    }
    if (s.funds < 2) {
      msgs.push(`【财政警报】机动资金仅剩 ${fmtRub(s.funds)}（低于 -1500 万卢布触发 ED1《直到大厦崩塌》），建议待命或外汇结汇！`);
    }

    if (msgs.length > 0) {
      banner.textContent = msgs.join(" ｜ ");
      banner.className = `alert-banner ${s.funds < 2 || (s.mIndex >= 62 && s.mIndex <= 74) ? "urgent" : ""}`;
    } else {
      banner.className = "alert-banner hidden";
    }
  },

  renderLedger() {
    const f = Game.calcFiscalBreakdown();
    const rows = [
      ["名义月度国家配额", fmtRub(f.baseQuota, true, true), "pos"],
      ["军工补贴 / 深空科研拨款", fmtRub(f.extraBonuses, true, true), f.extraBonuses >= 0 ? "pos" : "neg"],
      ["刚性维持（发射场/工资/通胀）", `-${fmtRub(f.upkeep)}`, "neg"],
      ["军政必保任务刚性摊派", `-${fmtRub(f.levy)}`, "neg"],
      ["── 扣除刚性后的净拨款", fmtRub(f.fixedNet, true, true), f.fixedNet >= 0 ? "pos" : "neg"],
      ["本月在研科技投入", `-${fmtRub(f.rdBurn)}`, "neg"],
      ["本月发射及乘组计划支出", `-${fmtRub(f.launchCost + f.crewCost)}`, "neg"]
    ];

    let html = rows.map((r) => `<tr><td>${r[0]}</td><td class="${r[2]}">${r[1]}</td></tr>`).join("");
    html += `<tr class="total-row"><td>月末预计结余资金</td><td class="${f.projectedEndFunds < 0 ? "neg" : "pos"}">${fmtRub(f.projectedEndFunds)}</td></tr>`;
    document.getElementById("ledger-table").innerHTML = html;
    this.renderFinanceChart(f);
  },

  // 财务室预算与收支扇区饼图（与档案面板风格统一）
  renderFinanceChart(f) {
    const s = Game.state;
    const ym = Game.getYearMonth();
    const periodEl = document.getElementById("finance-period-tag");
    const flagEl = document.getElementById("finance-status-flag");
    const svgEl = document.getElementById("finance-pie-svg");
    const legendEl = document.getElementById("finance-legend-list");
    const sumEl = document.getElementById("finance-summary-line");
    if (!svgEl || !legendEl) return;

    if (periodEl) periodEl.textContent = `${ym.label} 月度预算`;

    const netDelta = +(f.fixedNet - f.rdBurn - f.crewCost - f.launchCost).toFixed(1);
    const launchTotal = +(f.launchCost + f.crewCost).toFixed(1);
    const surplus = Math.max(0, netDelta);

    if (flagEl) {
      if (netDelta >= 0.5) {
        flagEl.textContent = "本月盈余 · 财政可控";
        flagEl.className = "tag-status tag-ok";
      } else if (netDelta >= -2.5) {
        flagEl.textContent = "资金吃紧 · 注意节流";
        flagEl.className = "tag-status tag-warn";
      } else {
        flagEl.textContent = "严重赤字 · 面临断流";
        flagEl.className = "tag-status tag-bad";
      }
    }

    const slices = [
      { label: "刚性维持 (基地/通胀)", val: f.upkeep, color: "#b8860b" },
      { label: "军政刚性摊派", val: f.levy, color: "#a8201a" },
      { label: "在研科技投入", val: f.rdBurn, color: "#2f5d8a" },
      { label: "发射与乘组排期", val: launchTotal, color: "#6d4c7d" },
      { label: "自由净盈余留存", val: surplus, color: "#266b3b" }
    ].filter((x) => x.val > 0);

    const totalVal = slices.reduce((acc, x) => acc + x.val, 0) || 1;
    const cx = 110;
    const cy = 110;
    const rOut = 88;
    const rIn = 44;
    let angleAcc = -Math.PI / 2;

    const polar = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];

    let pathsHtml = "";
    if (slices.length === 1) {
      pathsHtml = `<circle cx="${cx}" cy="${cy}" r="${(rOut + rIn) / 2}" fill="none" stroke="${slices[0].color}" stroke-width="${rOut - rIn}" />`;
    } else {
      slices.forEach((sl) => {
        const frac = sl.val / totalVal;
        const a0 = angleAcc;
        const a1 = angleAcc + frac * Math.PI * 2;
        angleAcc = a1;
        const largeArc = frac > 0.5 ? 1 : 0;
        const [x0, y0] = polar(rOut, a0);
        const [x1, y1] = polar(rOut, a1);
        const [ix1, iy1] = polar(rIn, a1);
        const [ix0, iy0] = polar(rIn, a0);
        const d = [
          `M ${x0.toFixed(2)} ${y0.toFixed(2)}`,
          `A ${rOut} ${rOut} 0 ${largeArc} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`,
          `L ${ix1.toFixed(2)} ${iy1.toFixed(2)}`,
          `A ${rIn} ${rIn} 0 ${largeArc} 0 ${ix0.toFixed(2)} ${iy0.toFixed(2)}`,
          "Z"
        ].join(" ");
        pathsHtml += `<path d="${d}" fill="${sl.color}" stroke="#f6f2e9" stroke-width="2" />`;
      });
    }

    const netColor = netDelta >= 0 ? "#266b3b" : "#a8201a";
    svgEl.innerHTML = `
      <circle cx="${cx}" cy="${cy}" r="${rOut + 4}" fill="none" stroke="#b9b09c" stroke-width="1" stroke-dasharray="3 3" />
      ${pathsHtml}
      <circle cx="${cx}" cy="${cy}" r="${rIn - 2}" fill="#f6f2e9" stroke="#b9b09c" stroke-width="1" />
      <text x="${cx}" y="${cy - 6}" text-anchor="middle" fill="#5b6063" font-size="10">月净变化</text>
      <text x="${cx}" y="${cy + 13}" text-anchor="middle" fill="${netColor}" font-size="14" font-weight="bold" font-family="Consolas, monospace">${fmtRub(netDelta, false, true)}</text>
    `;

    legendEl.innerHTML = [
      { label: "刚性维持", val: f.upkeep, color: "#b8860b" },
      { label: "军政摊派", val: f.levy, color: "#a8201a" },
      { label: "在研科技", val: f.rdBurn, color: "#2f5d8a" },
      { label: "发射乘组", val: launchTotal, color: "#6d4c7d" },
      { label: netDelta >= 0 ? "本月净余" : "当月赤字", val: Math.abs(netDelta), color: netDelta >= 0 ? "#266b3b" : "#a8201a" }
    ]
      .map((item) => {
        const pct = ((item.val / totalVal) * 100).toFixed(0);
        return `
          <div class="finance-legend-row">
            <span class="finance-legend-left">
              <span class="finance-swatch" style="background:${item.color}"></span>
              <span>${item.label}</span>
            </span>
            <span class="finance-legend-val">${fmtRub(item.val)} (${pct}%)</span>
          </div>
        `;
      })
      .join("");

    const totalOut = +(f.upkeep + f.levy + f.rdBurn + launchTotal).toFixed(1);
    sumEl.innerHTML =
      `总入账: <strong class="pos">+${fmtRub(f.totalIn)}</strong> ｜ 总支出: <strong class="neg">-${fmtRub(totalOut)}</strong> ｜ 成本系数: <strong>×${s.costInflationMult.toFixed(2)}</strong><br>` +
      `当前库银: <strong>${fmtRub(s.funds)}</strong> ｜ 预计月末: <strong class="${f.projectedEndFunds < 0 ? "neg" : "pos"}">${fmtRub(f.projectedEndFunds)}</strong>`;
  },

  renderStation() {
    const st = Game.state.station;
    const badge = document.getElementById("station-badge");
    if (st.deorbited) {
      badge.className = "tag-status tag-bad";
      badge.textContent = "已坠毁失能";
    } else if (st.health >= 65) {
      badge.className = "tag-status tag-ok";
      badge.textContent = "在轨稳定";
    } else if (st.health >= 35) {
      badge.className = "tag-status tag-warn";
      badge.textContent = "急需补给";
    } else {
      badge.className = "tag-status tag-bad";
      badge.textContent = "轨道危急";
    }

    document.getElementById("station-panel").innerHTML = `
      <div class="station-grid">
        <div class="stat-pill"><strong>当前平台:</strong> ${st.name}</div>
        <div class="stat-pill"><strong>轨道健康度:</strong> ${st.deorbited ? "已报废 (0%)" : st.health + "%"}</div>
        <div class="stat-pill"><strong>累计载人驻留:</strong> ${st.mannedMonths} 月</div>
        <div class="stat-pill"><strong>连续停飞间隔:</strong> ${st.monthsSinceManned} 月 (≥3月扣声望)</div>
      </div>
      <div class="station-desc">
        每月自然损耗 -4% 健康度。礼炮7→和平→胜利号可逐代提升驻留声望与“舞蹈/太空旅游”外汇收益。
      </div>
    `;
  },

  renderBureauActions() {
    const s = Game.state;
    const tag = document.getElementById("hidden-ledger-tag");
    tag.textContent = s.andropovEra ? "1982.11 后已永久封杀暗账" : "1979–1982.10 潜规则可用";

    const actions = [
      {
        id: "forex_to_funds",
        title: s.forexBlocked ? "【已封锁】外汇黑市/外贸结汇" : "外汇黑市/外贸渠道折现结汇",
        sub: s.forexBlocked ? "“渔夫”武装卫星引发全面金融封锁，外汇兑换不可用！" : "消耗 200 万美元 → 补充 +450 万卢布",
        cost: s.forexBlocked ? "不可用" : "-200 万美元",
        dark: false,
        disabled: s.forexBlocked || s.forex < 2.0
      },
      {
        id: "forex_upgrade_pads",
        title: s.forexBlocked ? "【已封锁】进口精密仪器检修" : "进口精密仪器检修发射台",
        sub: s.forexBlocked ? "金融封锁状态下无法采购西方精密仪器！" : "消耗 300 万美元 → 1号 +7% · 200号 +9% 可靠度 · 限1次/月",
        cost: s.forexBlocked ? "不可用" : "-300 万美元",
        dark: false,
        disabled: s.forexBlocked || s.forex < 3.0 || s.usedForexActionThisM
      },
      {
        id: "skim_maint",
        title: "【暗账】挪用发射台维护费",
        sub: "立刻捞回 +220 万卢布机动资金，但两工位可靠度暴跌且暗账+1、隐患+4%",
        cost: "暗账 +1",
        dark: true,
        disabled: s.andropovEra || s.usedHiddenThisM
      },
      {
        id: "fudge_rd",
        title: "【暗账】虚报首项在研科技试车进度",
        sub: "首位在研科技进度强制 +1.5 月，但暗账+1、隐藏故障率+3%",
        cost: "暗账 +1",
        dark: true,
        disabled: s.andropovEra || s.usedHiddenThisM || s.activeTechs.length === 0
      },
      {
        id: "cook_books",
        title: "【暗账】报喜不报忧粉饰月度汇报",
        sub: "克里姆林宫声望立刻 +4 · 暗账 +1",
        cost: "暗账 +1",
        dark: true,
        disabled: s.andropovEra || s.usedHiddenThisM
      }
    ];

    document.getElementById("bureau-actions").innerHTML = actions
      .map(
        (a) => `
        <button class="action-btn ${a.dark ? "dark-rule" : ""}" onclick="Game.doBureauAction('${a.id}')" ${a.disabled ? "disabled" : ""}>
          <div>
            <span class="action-title">${a.title}</span>
            <span class="action-sub">${a.sub}</span>
          </div>
          <span class="action-cost">${a.cost}</span>
        </button>
      `
      )
      .join("");
  },

  renderMilestones() {
    const ms = Game.state.milestones;
    const list = [
      ["礼炮 7 号 → 和平号 → 胜利号", ms.victoryDeployed ? "胜利号达成" : ms.mirDeployed ? "和平号达成" : ms.salyut7Deployed ? "礼炮7号达成" : "礼炮6号"],
      ["暴风雪号首飞（解锁4人座）", ms.buranFlown],
      ["深空序列：金星 / 火日 / 土 / 天 / 海", `${[ms.veneraDone, ms.deepProbeDone, ms.saturnDone, ms.uranusDone, ms.neptuneDone].filter(Boolean).length} / 5`],
      ["载人壮举：登月 / 绕火飞行", `${ms.moonDone ? "登月✓" : "月-"} / ${ms.marsOrbitDone ? "绕火✓" : "火-"}`]
    ];

    document.getElementById("milestones-panel").innerHTML = `<div class="milestone-list">${list
      .map((item) => {
        const val = item[1];
        const isDone = val === true || (typeof val === "string" && (val.includes("✓") || val.includes("5 / 5") || val.includes("胜利") || val.includes("和平")));
        return `
          <div class="ms-item ${isDone ? "done" : ""}">
            <span>${item[0]}</span>
            <strong>${val === true ? "✓ 已达成" : val === false ? "未完成" : val}</strong>
          </div>
        `;
      })
      .join("")}</div>`;
  },

  renderPads() {
    const s = Game.state;
    this.renderSinglePad("pad1", DATA.PAD1_MISSIONS, "pad1-rel", "pad1-lock-msg", "pad1-missions");
    this.renderSinglePad("pad2", DATA.PAD2_MISSIONS, "pad2-rel", "pad2-lock-msg", "pad2-missions");
    this.renderUltSlot();

    const crewBox = document.getElementById("crew-assign-box");
    const showCrew = s.pads.pad1.lockMonths === 0 && s.pads.pad1.selectedMission === "p1_soyuz_station";
    if (showCrew) {
      crewBox.classList.remove("hidden");
      const cap = Game.getShipCapacity();
      document.getElementById("crew-seat-title").textContent =
        cap === 4
          ? "乘组排班 · 暴风雪 4人编队"
          : cap === 3
            ? "乘组排班 · 联盟-T 3人座"
            : "乘组排班 · 2人座";

      const names = s.assignedCrew.map((id) => DATA.COSMONAUT_ROLES.find((r) => r.id === id)?.name.split(" ")[0]);
      document.getElementById("crew-synergy-preview").innerHTML =
        s.assignedCrew.length === 0
          ? `<span class="neg">尚未编入乘组</span>`
          : `已编入 (${s.assignedCrew.length}/${cap}): <strong>${names.join(" + ")}</strong>`;
    } else {
      crewBox.classList.add("hidden");
    }
  },

  renderUltSlot() {
    const s = Game.state;
    const ult = s.pads.ult;
    const lockEl = document.getElementById("ult-lock-msg");
    if (ult.lockMonths > 0) {
      lockEl.classList.remove("hidden");
      lockEl.textContent = `【终极槽冷却检修】终极工程试飞失利后正在清理场地（剩余 ${ult.lockMonths} 个月解封）。`;
    } else {
      lockEl.classList.add("hidden");
    }

    document.getElementById("ult-missions").innerHTML = DATA.ULT_MISSIONS.map((m) => {
      const techMissing = m.reqTech && !s.techDone[m.reqTech];
      const bizBlocked = m.isCommercial && s.commercialFrozen;
      const disabled = (m.id !== "ult_none" && (ult.lockMonths > 0 || techMissing || bizBlocked));
      const selected = ult.selectedMission === m.id && !disabled;
      const cost = Game.getMissionCost("ult", m.id);

      let extraStatus = "";
      if (bizBlocked) extraStatus = " [极地五号停摆]";
      else if (techMissing) extraStatus = ` [需：${DATA.TECHS[m.reqTech].name}]`;
      else if (m.id !== "ult_none") extraStatus = " [✓ 已就绪]";

      return `
        <button class="mission-opt ${selected ? "selected" : ""}" onclick="Game.selectMission('ult', '${m.id}')" ${disabled ? "disabled" : ""}>
          <div class="m-name">
            <span>${m.name}</span>
            <span class="m-tag ${m.tagClass}">${m.tag}</span>
          </div>
          <div class="m-meta">预算: ${fmtRub(cost)}${extraStatus}</div>
          <div class="m-desc">${m.desc}</div>
        </button>
      `;
    }).join("");
  },

  renderSinglePad(padKey, missionList, relId, lockId, containerId) {
    const s = Game.state;
    const pad = s.pads[padKey];
    document.getElementById(relId).textContent = `可靠度: ${pad.rel}%`;

    const lockEl = document.getElementById(lockId);
    if (pad.lockMonths > 0) {
      lockEl.classList.remove("hidden");
      lockEl.textContent = `【工位封锁整顿】受事故或审计核查影响，本工位暂停发射（剩余 ${pad.lockMonths} 个月解封）。`;
    } else {
      lockEl.classList.add("hidden");
    }

    document.getElementById(containerId).innerHTML = missionList
      .map((m) => {
        const techMissing = m.reqTech && !s.techDone[m.reqTech];
        const alreadyDone = m.uniqueFlag && s.milestones[m.uniqueFlag];
        const bizBlocked = m.isCommercial && s.commercialFrozen;
        const disabled = pad.lockMonths > 0 || techMissing || alreadyDone || bizBlocked;
        const selected = pad.lockMonths === 0 && pad.selectedMission === m.id && !disabled;
        const cost = Game.getMissionCost(padKey, m.id);

        let extraStatus = "";
        if (alreadyDone) extraStatus = " [已完成]";
        else if (bizBlocked) extraStatus = " [极地五号停摆]";
        else if (techMissing) extraStatus = ` [需：${DATA.TECHS[m.reqTech].name}]`;

        return `
          <button class="mission-opt ${selected ? "selected" : ""}" onclick="Game.selectMission('${padKey}', '${m.id}')" ${disabled ? "disabled" : ""}>
            <div class="m-name">
              <span>${m.name}</span>
              <span class="m-tag ${m.tagClass}">${m.tag}</span>
            </div>
            <div class="m-meta">预算: ${fmtRub(cost)}${extraStatus}</div>
            <div class="m-desc">${m.desc}</div>
          </button>
        `;
      })
      .join("");
  },

  renderCosmonauts() {
    const s = Game.state;
    const cap = Game.getShipCapacity();
    document.getElementById("ship-cap-badge").textContent = `当前容量: ${cap} 人座`;

    document.getElementById("cosmonaut-grid").innerHTML = DATA.COSMONAUT_ROLES.map((r) => {
      const assigned = s.assignedCrew.includes(r.id);
      const cut = s.reserveCut && r.id === "reserve";
      return `
        <div class="cosmo-card ${assigned ? "assigned" : ""}">
          <div class="cosmo-top">
            <span>${r.name}</span>
            <span>${r.cost > 0 ? `+${fmtRub(r.cost)}` : "无额外费"}</span>
          </div>
          <div class="cosmo-stats">${r.poolLabel}</div>
          <div class="cosmo-stats">${r.summary}</div>
          <button class="cosmo-btn" onclick="Game.toggleCrewRole('${r.id}')" ${cut ? "disabled" : ""}>
            ${cut ? "已在1982精简裁撤" : assigned ? "✓ 已编入乘组" : "+ 编入乘组"}
          </button>
        </div>
      `;
    }).join("");
  },

  buildTechCardHtml(t) {
    const s = Game.state;
    const done = !!s.techDone[t.id];
    const active = s.activeTechs.includes(t.id);
    const avail = Game.isTechAvailable(t.id);
    const prog = s.techProgress[t.id] || 0;

    let btnHtml = "";
    if (done) {
      btnHtml = `<span class="tag-status tag-ok">✓ 已列装</span>`;
    } else if (!avail.ok) {
      btnHtml = `<button class="btn-tech" disabled>未解锁</button>`;
    } else if (active) {
      btnHtml = `<button class="btn-tech btn-active" onclick="Game.toggleTech('${t.id}')">在研 (${prog.toFixed(1)}/${t.months}月) · 暂停</button>`;
    } else {
      btnHtml = `<button class="btn-tech" onclick="Game.toggleTech('${t.id}')">立项 (-${fmtRub(t.upkeepPerM, false)}/月 · ${t.months}月)</button>`;
    }

    const prereqHtml = t.prereqs.length || t.reqMission
      ? `<div class="tech-prereq-line">前置: ${[
          ...t.prereqs.map((pid) => `<span class="${s.techDone[pid] ? "met" : "unmet"}">${DATA.TECHS[pid].name}</span>`),
          ...(t.reqMission
            ? [
                `<span class="${s.milestones[t.reqMission] ? "met" : "unmet"}">${
                  t.reqMission === "buranFlown" ? "暴风雪试飞" : t.reqMission === "deepProbeDone" ? "发射火/日探测器" : "绕火飞行"
                }</span>`
              ]
            : [])
        ].join(" + ")}</div>`
      : "";

    return `
      <div class="tech-node ${done ? "done" : active ? "active" : !avail.ok ? "locked" : ""}">
        <div class="tech-info">
          <div class="tech-name">${t.name}</div>
          <div class="tech-effect">${t.effect}</div>
          ${prereqHtml}
          ${active && !done ? `<div class="tech-prog">当前进度: ${prog.toFixed(1)} / ${t.months} 月</div>` : ""}
        </div>
        ${btnHtml}
      </div>
    `;
  },

  renderTechTree() {
    const s = Game.state;
    const doneCount = Object.keys(s.techDone).length;
    const totalCount = Object.keys(DATA.TECHS).length;
    document.getElementById("rd-slots-badge").textContent = `在研: ${s.activeTechs.length}/2 · 已完成: ${doneCount}/${totalCount}`;

    const tabs = [
      { id: "available", label: "在研/可研" },
      { id: "base", label: "基础(21)" },
      { id: "biz", label: "商业(6)" },
      { id: "deep", label: "深空(6)" },
      { id: "mil", label: "军事(6)" },
      { id: "done", label: `已完(${doneCount})` }
    ];

    document.getElementById("tech-tabs").innerHTML = tabs
      .map(
        (tb) => `<button class="tech-tab-btn ${s.techFilter === tb.id ? "active" : ""}" onclick="Game.setTechFilter('${tb.id}')">${tb.label}</button>`
      )
      .join("");

    const all = Object.values(DATA.TECHS);
    let list = [];
    if (s.techFilter === "available") {
      list = all.filter((t) => s.activeTechs.includes(t.id) || Game.isTechAvailable(t.id).ok);
      list.sort((a, b) => (s.activeTechs.includes(b.id) ? 1 : 0) - (s.activeTechs.includes(a.id) ? 1 : 0) || a.tier - b.tier);
    } else if (s.techFilter === "done") {
      list = all.filter((t) => s.techDone[t.id]);
    } else {
      list = all.filter((t) => t.cat === s.techFilter).sort((a, b) => a.tier - b.tier);
    }

    document.getElementById("tech-tree-container").innerHTML =
      list.length === 0
        ? `<div class="tag-hint" style="padding:10px;">当前筛选下暂无科技节点。</div>`
        : `<div class="tech-nodes-row">${list.map((t) => this.buildTechCardHtml(t)).join("")}</div>`;

    TechMap.render();
  },

  renderFullTechTreeModal() {
    const html = DATA.TECH_CATEGORIES.map((cat) => {
      const nodes = Object.values(DATA.TECHS)
        .filter((t) => t.cat === cat.id)
        .sort((a, b) => a.tier - b.tier);
      return `
        <div class="tt-col tt-col-${cat.id}">
          <div class="tt-col-title">${cat.name}</div>
          ${nodes.map((t) => this.buildTechCardHtml(t)).join("")}
        </div>
      `;
    }).join("");
    document.getElementById("techtree-full-grid").innerHTML = html;
  },

  openTechTreeModal() {
    this.renderFullTechTreeModal();
    document.getElementById("techtree-modal").classList.remove("hidden");
  },

  closeTechTreeModal() {
    document.getElementById("techtree-modal").classList.add("hidden");
  },

  renderLogs() {
    const s = Game.state;
    document.getElementById("log-feed").innerHTML = s.logs
      .map(
        (l) => `
        <div class="log-entry log-${l.type}">
          <span class="log-q">[${l.q}]</span>${l.text}
        </div>
      `
      )
      .join("");
  },

  renderCommitBar() {
    const s = Game.state;
    const f = Game.calcFiscalBreakdown();
    const ym = Game.getYearMonth();

    const p1Name = s.pads.pad1.lockMonths > 0
      ? `停飞(${s.pads.pad1.lockMonths}月)`
      : (DATA.PAD1_MISSIONS.find((x) => x.id === s.pads.pad1.selectedMission)?.tag || "待命");
    const p2Name = s.pads.pad2.lockMonths > 0
      ? `停飞(${s.pads.pad2.lockMonths}月)`
      : (DATA.PAD2_MISSIONS.find((x) => x.id === s.pads.pad2.selectedMission)?.name.slice(0, 7) || "待命");
    const ultName = s.pads.ult.selectedMission !== "ult_none"
      ? ` ★终极:${DATA.ULT_MISSIONS.find((x) => x.id === s.pads.ult.selectedMission)?.tag || ""}`
      : "";
    const padSumEl = document.getElementById("commit-pad-summary");
    if (padSumEl) {
      padSumEl.textContent = `1号[${p1Name}] ｜ 200号[${p2Name}]${ultName}`;
    }

    document.getElementById("commit-preview").textContent =
      `发射+乘组: -${fmtRub(f.launchCost + f.crewCost, false)} ｜ 在研: -${fmtRub(f.rdBurn, false)} ｜ 预计结余: ${fmtRub(f.projectedEndFunds)}`;

    const btn = document.getElementById("btn-next-turn");
    btn.textContent = Game.state.mIndex >= DATA.TOTAL_MONTHS
      ? "批准 1991 年 12 月终局排期 · 迎接历史结算 ▶"
      : `批准 ${ym.fullLabel} 排期 · 推进至下一月 ▶`;
    const miniBtn = document.getElementById("dept-commit-btn");
    if (miniBtn) {
      miniBtn.textContent = Game.state.mIndex >= DATA.TOTAL_MONTHS
        ? "迎接 1991.12 终局结算 ▶"
        : `推进至下一月 (${ym.label}) ▶`;
    }
  },

  openEventModal(ev, ymLabel) {
    document.getElementById("event-date").textContent = ymLabel;
    document.getElementById("event-code").textContent = `电报编号：${ev.code}`;
    document.getElementById("event-title").textContent = ev.title;
    document.getElementById("event-history").textContent = `历史底色：${ev.history}`;
    document.getElementById("event-desc").innerText = ev.desc;

    document.getElementById("event-choices").innerHTML = ev.choices
      .map(
        (c, idx) => `
        <button class="choice-btn" onclick="UI.chooseEventOption(${idx})" ${c.disabled ? "disabled" : ""}>
          <span class="choice-title">${c.title}</span>
          <span class="choice-effect">${c.effect}</span>
        </button>
      `
      )
      .join("");

    document.getElementById("event-modal").classList.remove("hidden");
  },

  chooseEventOption(idx) {
    const s = Game.state;
    const ev = s.pendingEvent;
    if (!ev) return;
    const choice = ev.choices[idx];
    s.pendingEvent = null;
    document.getElementById("event-modal").classList.add("hidden");
    choice.apply(s);
    if (!s.ended) {
      this.renderAll();
    }
  },

  openReportModal(title, items, onClose) {
    this.reportCallback = onClose;
    document.getElementById("report-title").textContent = title;
    document.getElementById("report-body").innerHTML = items
      .map((it) => `<div class="report-item ${it.good ? "rep-good" : "rep-bad"}">${it.text}</div>`)
      .join("");
    document.getElementById("report-modal").classList.remove("hidden");
  },

  closeReportModal() {
    document.getElementById("report-modal").classList.add("hidden");
    if (this.reportCallback) {
      const cb = this.reportCallback;
      this.reportCallback = null;
      cb();
    }
    this.renderAll();
  },

  openEndingModal(endingId, early) {
    const s = Game.state;
    const e = DATA.ENDINGS[endingId];
    const ym = Game.getYearMonth();
    document.getElementById("ending-classification").textContent = early
      ? `【提前终止档案 · ${ym.fullLabel}】`
      : `【${ym.fullLabel} · 历史终局解密档案】`;
    document.getElementById("ending-kicker").textContent = `${e.order || e.code || ""}｜${e.subtitle}`;
    document.getElementById("ending-title").textContent = e.title;
    document.getElementById("ending-seal").textContent = e.seal;

    const imgEl = document.getElementById("ending-img");
    const capEl = document.getElementById("ending-photo-caption");
    if (imgEl) {
      imgEl.src = e.image || "";
      imgEl.alt = `${e.code} ${e.title}`;
    }
    if (capEl) {
      capEl.textContent = e.imageCaption || `${e.code} · ${e.title}`;
    }

    const sourceEl = document.getElementById("ending-source");
    if (sourceEl) {
      sourceEl.textContent = e.source || "";
      sourceEl.classList.toggle("hidden", !e.source);
    }

    const proseHtml = String(e.prose || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const isDialogue = /^(记者|谢尔盖|地面控制站|瓦利娅|——)/.test(line);
        return `<p class="${isDialogue ? "ending-dialogue" : ""}">${line}</p>`;
      })
      .join("");
    document.getElementById("ending-prose").innerHTML = proseHtml;
    document.getElementById("ending-eval").textContent = e.eval;
    document.getElementById("ending-stats").innerHTML = `
      <div>历时月份: ${s.mIndex} / ${DATA.TOTAL_MONTHS}</div>
      <div>最终资金: ${fmtRub(s.funds)}</div>
      <div>外汇储备: ${fmtUsd(s.forex)}</div>
      <div>政治声望: ${s.prestige} / 100</div>
      <div>军方好感: ${s.military} / 100</div>
      <div>科技完成: ${Object.keys(s.techDone).length} / 39</div>
    `;
    document.getElementById("ending-modal").classList.remove("hidden");
  },

  openStampsModal() {
    this.renderStampsModal();
    document.getElementById("stamps-modal").classList.remove("hidden");
  },

  closeStampsModal() {
    document.getElementById("stamps-modal").classList.add("hidden");
  },

  renderStampsModal() {
    const unlocked = this.getUnlockedStamps();
    document.getElementById("stamps-grid").innerHTML = Object.values(DATA.ENDINGS)
      .map((e) => {
        const isUnlocked = unlocked.includes(e.id);
        return `
          <div class="stamp-card ${isUnlocked ? "unlocked" : ""}">
            ${isUnlocked && e.image ? `<img class="stamp-thumb" src="${e.image}" alt="${e.title}" />` : ""}
            <span class="stamp-badge ${e.sealClass}">${isUnlocked ? e.seal : "？ 未解锁印章"}</span>
            <strong>${e.title}</strong>
            <div class="tag-hint">${e.order || e.code || ""} · ${e.subtitle}</div>
            <div style="font-size:11.5px; color:#555;">
              ${isUnlocked ? e.eval : "完成对应历史岔路即可在本地永久盖下这枚印章。"}
            </div>
          </div>
        `;
      })
      .join("");
  },

  openGuideModal() {
    document.getElementById("guide-modal").classList.remove("hidden");
  },

  closeGuideModal() {
    document.getElementById("guide-modal").classList.add("hidden");
  },

  hideAllModals() {
    ["event-modal", "report-modal", "ending-modal", "stamps-modal", "guide-modal", "techtree-modal"].forEach((id) => {
      document.getElementById(id).classList.add("hidden");
    });
  },

  toastTimer: null,
  showToast(msg, isWarn = false) {
    const el = document.getElementById("save-toast");
    if (!el) return;
    el.textContent = msg;
    el.className = `save-toast ${isWarn ? "is-warn" : ""}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      el.classList.add("hidden");
    }, 3400);
  }
};

// 研发部可拖拽缩放 2D 科技树全景战略地图控制器
const TechMap = {
  scale: 0.78,
  isDragging: false,
  wasDragged: false,
  startX: 0,
  startY: 0,
  startScrollLeft: 0,
  startScrollTop: 0,
  initialized: false,

  init() {
    if (this.initialized) return;
    this.initialized = true;
    const vp = document.getElementById("rd-map-viewport");
    if (!vp) return;

    vp.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      this.isDragging = true;
      this.wasDragged = false;
      this.startX = e.clientX;
      this.startY = e.clientY;
      this.startScrollLeft = vp.scrollLeft;
      this.startScrollTop = vp.scrollTop;
      vp.classList.add("dragging");
    });

    window.addEventListener("pointermove", (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.startX;
      const dy = e.clientY - this.startY;
      if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
        this.wasDragged = true;
      }
      vp.scrollLeft = this.startScrollLeft - dx;
      vp.scrollTop = this.startScrollTop - dy;
    });

    const endDrag = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      vp.classList.remove("dragging");
      setTimeout(() => {
        this.wasDragged = false;
      }, 30);
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);

    vp.addEventListener("wheel", (e) => {
      if (e.ctrlKey || Math.abs(e.deltaY) > 0) {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.08 : -0.08;
        this.zoomBy(delta);
      }
    }, { passive: false });

    this.applyZoom();
  },

  zoomBy(delta) {
    this.scale = Math.max(0.42, Math.min(1.3, +(this.scale + delta).toFixed(2)));
    this.applyZoom();
  },

  resetView() {
    this.scale = 1.0;
    this.applyZoom();
  },

  fitView() {
    const vp = document.getElementById("rd-map-viewport");
    if (!vp) return;
    const w = vp.clientWidth || 1000;
    this.scale = Math.max(0.42, Math.min(1.0, +((w - 24) / 1700).toFixed(2)));
    this.applyZoom();
    vp.scrollLeft = 0;
    vp.scrollTop = 0;
  },

  toggleFullscreen() {
    const panel = document.getElementById("rd-map-panel");
    const btn = document.getElementById("btn-map-expand");
    if (!panel) return;
    const full = panel.classList.toggle("fullscreen-map");
    if (btn) btn.textContent = full ? "✕ 退出大图" : "⛶ 展开大图";
    this.applyZoom();
  },

  applyZoom() {
    const sizer = document.getElementById("rd-map-sizer");
    const stage = document.getElementById("rd-map-stage");
    const lbl = document.getElementById("rd-map-zoom-label");
    if (sizer) {
      sizer.style.width = `${Math.round(1700 * this.scale)}px`;
      sizer.style.height = `${Math.round(1500 * this.scale)}px`;
    }
    if (stage) {
      stage.style.transform = `scale(${this.scale})`;
    }
    if (lbl) {
      lbl.textContent = `${Math.round(this.scale * 100)}%`;
    }
  },

  getNodeCoords(t) {
    const x = 24 + t.mapCol * 276;
    const y = 54 + (t.mapRow - 1) * 126;
    return { x, y, w: 240, h: 92 };
  },

  onNodeClick(techId) {
    if (this.wasDragged) return;
    Game.toggleTech(techId);
  },

  render() {
    const svg = document.getElementById("rd-map-svg");
    const nodesBox = document.getElementById("rd-map-nodes");
    if (!svg || !nodesBox || !Game.state) return;

    const s = Game.state;
    const all = Object.values(DATA.TECHS);

    // 1. 生成 SVG 依赖连接线
    let paths = "";
    all.forEach((dst) => {
      const dRect = this.getNodeCoords(dst);
      const ex = dRect.x + dRect.w / 2;
      const ey = dRect.y;

      dst.prereqs.forEach((srcId) => {
        const src = DATA.TECHS[srcId];
        if (!src) return;
        const sRect = this.getNodeCoords(src);
        const sx = sRect.x + sRect.w / 2;
        const sy = sRect.y + sRect.h;
        const met = !!s.techDone[srcId];
        const color = met ? "#266b3b" : "#8b8372";
        const width = met ? "2.2" : "1.4";
        const dash = met ? "" : 'stroke-dasharray="4 3"';
        const marker = met ? "url(#rdArrowMet)" : "url(#rdArrowLock)";
        const midY = (sy + ey) / 2;
        paths += `<path d="M ${sx} ${sy} C ${sx} ${midY}, ${ex} ${midY}, ${ex} ${ey}" fill="none" stroke="${color}" stroke-width="${width}" ${dash} marker-end="${marker}" />`;
      });
    });

    svg.innerHTML = `
      <defs>
        <marker id="rdArrowMet" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#266b3b" />
        </marker>
        <marker id="rdArrowLock" markerWidth="8" markerHeight="6" refX="7" refY="3" orient="auto">
          <polygon points="0 0, 8 3, 0 6" fill="#8b8372" />
        </marker>
      </defs>
      ${paths}
    `;

    // 2. 生成科技节点卡片
    nodesBox.innerHTML = all
      .map((t) => {
        const c = this.getNodeCoords(t);
        const done = !!s.techDone[t.id];
        const active = s.activeTechs.includes(t.id);
        const avail = Game.isTechAvailable(t.id);
        const prog = s.techProgress[t.id] || 0;

        let cls = "rd-map-node";
        let statusText = "";
        if (done) {
          cls += " done";
          statusText = `<span style="color:#1d572e;font-weight:700;">✓ 已列装</span>`;
        } else if (active) {
          cls += " active";
          statusText = `<span style="color:#8c4a00;font-weight:700;">在研 ${prog.toFixed(1)}/${t.months}月</span>`;
        } else if (avail.ok) {
          statusText = `<span style="color:#a8201a;font-weight:700;">可立项 (${t.months}月)</span>`;
        } else {
          cls += " locked";
          statusText = `<span style="color:#666;">${avail.reason.replace("需前置：", "需:")}</span>`;
        }

        return `
          <div class="${cls}" style="left:${c.x}px; top:${c.y}px;" onclick="TechMap.onNodeClick('${t.id}')" title="${t.name}：${t.effect}">
            <div class="rd-node-title">${t.name}</div>
            <div class="rd-node-desc">${t.effect}</div>
            <div class="rd-node-foot">
              <span>-${fmtRub(t.upkeepPerM, false)}/月</span>
              ${statusText}
            </div>
          </div>
        `;
      })
      .join("");
  }
};

// 交互式聚光灯新手/玩法引导控制器
const Tutorial = {
  active: false,
  index: 0,
  savedView: "pad",
  initialized: false,

  steps: [
    {
      target: ".metrics-strip",
      view: "hub",
      prefer: "bottom",
      title: "拜科努尔核心指标（1979–1991 · 156 个月）",
      body:
        "你的目标是带领基地熬过 13 年预算萎缩与解体风暴。<br>" +
        "• <strong>机动资金</strong>：低于 -1500 万卢布触发破产坏结局。<br>" +
        "• <strong>外汇储备</strong>（美元）：通过商业/外交任务获取，可结汇为卢布或买精密仪器。<br>" +
        "• <strong>政治声望</strong>：归零即撤职；<strong>军方好感</strong>过低将被削减预算。<br>" +
        "• <strong>内部暗账</strong>：早期应急暗账会在 1982.11 审计风暴被清算。"
    },
    {
      target: ".base-ground-scene",
      view: "hub",
      prefer: "bottom",
      title: "拜科努尔基地广场：点击建筑进入部门",
      body:
        "这片草原基地矗立着三大核心建筑，直接点击即可进入对应部门管理：<br>" +
        "• <strong>财务室（FINANCE）</strong>：查看预算饼图、兑换外汇与动用暗账。<br>" +
        "• <strong>研发部（TECH）</strong>：推进 4 大门类 39 项科技与全景地图。<br>" +
        "• <strong>发射台（LAUNCHER）</strong>：统筹常规工位、终极工程、乘组与空间站。"
    },
    {
      target: "#pad1-card",
      view: "pad",
      prefer: "bottom",
      title: "1 号与 200 号常规工位排期",
      body:
        "• <strong>1 号工位</strong>主要执行联盟载人驻留、外交飞行与轻型载荷；<br>" +
        "• 右侧 <strong>200 号重型工位</strong>负责空间站部署、重型商单与深空探测。<br>" +
        "点击任务卡即可选中本月发射计划。注意工位可靠度与维持费，发射失败将锁台整顿！"
    },
    {
      target: ".pad-bottom-grid",
      view: "pad",
      prefer: "top",
      title: "航天员乘组与空间站态势",
      body:
        "当 1 号工位安排<strong>载人驻留</strong>时，点击下方职能卡即可编入/移出乘组（初始限 2 人，研发联盟-T/暴风雪可扩展至 3–4 人）。<br>" +
        "右侧<strong>空间站</strong>每月损耗健康度，长期无人驻留会连月扣减政治声望。"
    },
    {
      target: ".ult-slot-panel",
      view: "pad",
      prefer: "top",
      title: "0 号终极工程专属发射槽（5 大胜利路线）",
      body:
        "本作共 7 种结局。除崩盘（ED1）与常规解体（ED2）外，解锁高阶科技后可在此独立发起：<br>" +
        "<strong>贝洛伯格空天飞机（ED3商业）</strong>、<strong>载人登火（ED4征服）</strong>、<strong>星阶太空电梯（ED5最好）</strong>、<strong>海燕光帆（ED6探索）</strong> 或 <strong>剑龙天基系统（ED7军事）</strong>！"
    },
    {
      target: "#rd-map-panel",
      view: "rd",
      prefer: "top",
      title: "研发部与全景战略科技树",
      body:
        "科技树分为<strong>基础 / 商业 / 深空 / 军事</strong>四门类，最多<strong>同时在研 2 项</strong>（按月消耗资金）。<br>" +
        "全景地图支持<strong>按住拖拽平移、滚轮缩放、直接点击节点立项或暂停</strong>，绿色实线表示前置已满足。"
    },
    {
      target: "#view-finance .finance-layout",
      view: "finance",
      prefer: "bottom",
      title: "财政拆解、外汇结汇与暗账红线",
      body:
        "“表面拨款”大部分被刚性维持与军政摊派吞噬，需要靠商单与外汇维持运转。<br>" +
        "右下角可用<strong>外汇折现资金</strong>或<strong>进口仪器修台</strong>；1982.10 前虽可记“暗账”救急，但 1982.11 审计时累计 <strong>≥3 笔</strong>将直接触发撤职结局！"
    },
    {
      target: ".turn-commit-box",
      view: "hub",
      prefer: "right",
      title: "核对费用并推进至下一月",
      body:
        "安排好本月任务与研发后，返回基地广场核对收支并点击<strong>“批准本月排期 · 推进至下一月”</strong>（部门顶栏也设有快捷推进键）。<br>" +
        "历史拐点事件（如 1983 发射台火灾、1985 礼炮-7 抢修、1986 切尔诺贝利、1991 解体）会弹窗由你抉择。游玩中可随时按 <strong>H</strong> 重开本指引！"
    }
  ],

  init() {
    if (this.initialized) return;
    this.initialized = true;

    window.addEventListener("resize", () => {
      if (this.active) this.positionStep();
    });
    window.addEventListener(
      "scroll",
      () => {
        if (this.active) this.positionStep();
      },
      true
    );

    document.addEventListener("keydown", (e) => {
      const tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea") return;

      if (this.active) {
        if (e.key === "Escape") {
          e.preventDefault();
          SFX.play("L");
          this.skip();
        } else if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          SFX.play("S");
          this.next();
        } else if (e.key === "ArrowLeft") {
          if (this.index > 0) {
            e.preventDefault();
            SFX.play("S");
            this.prev();
          }
        }
        return;
      }

      const inGame = !document.getElementById("game-shell").classList.contains("hidden");
      const hasOpenModal = ["event-modal", "report-modal", "ending-modal", "stamps-modal", "techtree-modal", "guide-modal"].some(
        (id) => !document.getElementById(id).classList.contains("hidden")
      );
      if (inGame && !hasOpenModal && (e.key === "h" || e.key === "H" || e.key === "?")) {
        e.preventDefault();
        SFX.play("L");
        this.start(true);
      }
    });
  },

  startFromTitle() {
    Game.enterGame(true);
  },

  start(manual = false) {
    if (!Game.state) return;
    UI.hideAllModals();
    this.savedView = Game.state.activeView || "pad";
    this.active = true;
    this.index = 0;
    document.getElementById("tour-overlay").classList.remove("hidden");
    this.renderStep();
    if (!manual) {
      localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
    }
  },

  renderStep() {
    const step = this.steps[this.index];
    if (!step) return;

    if (step.view && Game.state.activeView !== step.view) {
      Game.switchView(step.view);
    }

    document.getElementById("tour-step-badge").textContent = `第 ${this.index + 1} / ${this.steps.length} 步`;
    document.getElementById("tour-title").textContent = step.title;
    document.getElementById("tour-body").innerHTML = step.body;

    const prevBtn = document.getElementById("btn-tour-prev");
    const nextBtn = document.getElementById("btn-tour-next");
    if (prevBtn) prevBtn.disabled = this.index === 0;
    if (nextBtn) {
      nextBtn.textContent = this.index === this.steps.length - 1 ? "完成并开始指挥！(Enter)" : "下一步 →";
    }

    const targetEl = document.querySelector(step.target);
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: "auto", block: "center", inline: "nearest" });
    }

    requestAnimationFrame(() => {
      this.positionStep();
      setTimeout(() => {
        if (this.active) this.positionStep();
      }, 90);
    });
  },

  positionStep() {
    if (!this.active) return;
    const step = this.steps[this.index];
    const targetEl = step ? document.querySelector(step.target) : null;
    const spot = document.getElementById("tour-spotlight");
    const arrow = document.getElementById("tour-arrow");
    const card = document.getElementById("tour-card");
    if (!spot || !arrow || !card || !targetEl) return;

    const raw = targetEl.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 6;

    const sLeft = Math.max(4, raw.left - pad);
    const sTop = Math.max(4, raw.top - pad);
    const sRight = Math.min(vw - 4, raw.right + pad);
    const sBottom = Math.min(vh - 4, raw.bottom + pad);
    const sW = Math.max(40, sRight - sLeft);
    const sH = Math.max(30, sBottom - sTop);

    spot.style.left = `${sLeft}px`;
    spot.style.top = `${sTop}px`;
    spot.style.width = `${sW}px`;
    spot.style.height = `${sH}px`;

    const cRect = card.getBoundingClientRect();
    const cw = cRect.width || 420;
    const ch = cRect.height || 210;
    const arrowSize = 46;
    const gap = 14;

    const spaceBelow = vh - sBottom;
    const spaceAbove = sTop;
    const spaceRight = vw - sRight;
    const spaceLeft = sLeft;

    let place = step.prefer || "bottom";
    const fits = {
      bottom: spaceBelow >= ch + arrowSize + gap,
      top: spaceAbove >= ch + arrowSize + gap,
      right: spaceRight >= cw + arrowSize + gap,
      left: spaceLeft >= cw + arrowSize + gap
    };

    if (!fits[place]) {
      const order = ["bottom", "top", "right", "left"];
      const valid = order.find((d) => fits[d]);
      if (valid) {
        place = valid;
      } else {
        place = order.sort((a, b) => {
          const map = { bottom: spaceBelow, top: spaceAbove, right: spaceRight, left: spaceLeft };
          return map[b] - map[a];
        })[0];
      }
    }

    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const midX = sLeft + sW / 2;
    const midY = sTop + sH / 2;

    let cardLeft = 12;
    let cardTop = 12;
    let arrLeft = 0;
    let arrTop = 0;
    let dirClass = "dir-down";

    if (place === "bottom") {
      arrLeft = clamp(midX - arrowSize / 2, 16, vw - arrowSize - 16);
      arrTop = clamp(sBottom + 4, 8, vh - ch - arrowSize - 16);
      cardLeft = clamp(midX - cw / 2, 12, vw - cw - 12);
      cardTop = clamp(arrTop + arrowSize + 4, 12, vh - ch - 12);
      dirClass = "dir-up";
    } else if (place === "top") {
      arrLeft = clamp(midX - arrowSize / 2, 16, vw - arrowSize - 16);
      arrTop = clamp(sTop - arrowSize - 4, ch + 16, vh - arrowSize - 8);
      cardLeft = clamp(midX - cw / 2, 12, vw - cw - 12);
      cardTop = clamp(arrTop - ch - 4, 12, vh - ch - 12);
      dirClass = "dir-down";
    } else if (place === "right") {
      arrLeft = clamp(sRight + 4, 8, vw - cw - arrowSize - 16);
      arrTop = clamp(midY - arrowSize / 2, 16, vh - arrowSize - 16);
      cardLeft = clamp(arrLeft + arrowSize + 4, 12, vw - cw - 12);
      cardTop = clamp(midY - ch / 2, 12, vh - ch - 12);
      dirClass = "dir-left";
    } else {
      arrLeft = clamp(sLeft - arrowSize - 4, cw + 16, vw - arrowSize - 8);
      arrTop = clamp(midY - arrowSize / 2, 16, vh - arrowSize - 16);
      cardLeft = clamp(arrLeft - cw - 4, 12, vw - cw - 12);
      cardTop = clamp(midY - ch / 2, 12, vh - ch - 12);
      dirClass = "dir-right";
    }

    card.style.left = `${Math.round(cardLeft)}px`;
    card.style.top = `${Math.round(cardTop)}px`;
    arrow.style.left = `${Math.round(arrLeft)}px`;
    arrow.style.top = `${Math.round(arrTop)}px`;
    arrow.className = `tour-arrow ${dirClass}`;
  },

  next() {
    if (!this.active) return;
    if (this.index + 1 >= this.steps.length) {
      this.close();
    } else {
      this.index += 1;
      this.renderStep();
    }
  },

  prev() {
    if (!this.active || this.index <= 0) return;
    this.index -= 1;
    this.renderStep();
  },

  skip() {
    this.close();
  },

  close() {
    this.active = false;
    localStorage.setItem(TUTORIAL_SEEN_KEY, "1");
    document.getElementById("tour-overlay").classList.add("hidden");
    if (Game.state && this.savedView && Game.state.activeView !== this.savedView) {
      Game.switchView(this.savedView);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
};

window.addEventListener("DOMContentLoaded", () => {
  Game.init();
});
