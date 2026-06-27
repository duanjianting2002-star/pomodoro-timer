// ==================== 番茄钟应用逻辑 ====================

// --- DOM 元素 ---
const timerText = document.getElementById('timerText');
const timerLabel = document.getElementById('timerLabel');
const progressFill = document.getElementById('progressFill');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const closeBtn = document.getElementById('closeBtn');
const settingsToggle = document.getElementById('settingsToggle');
const settingsPanel = document.getElementById('settingsPanel');
const todayCount = document.getElementById('todayCount');
const todayMinutes = document.getElementById('todayMinutes');
const focusDurationInput = document.getElementById('focusDuration');
const shortBreakDurationInput = document.getElementById('shortBreakDuration');
const longBreakDurationInput = document.getElementById('longBreakDuration');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');
const modeButtons = document.querySelectorAll('.mode-btn');

// --- 音频上下文（延迟初始化） ---
let audioCtx = null;

// --- 状态 ---
const STATE = { IDLE: 'idle', RUNNING: 'running', PAUSED: 'paused' };

const state = {
  status: STATE.IDLE,
  mode: 'focus',            // 'focus' | 'shortBreak' | 'longBreak'
  totalSeconds: 25 * 60,    // 当前模式总秒数
  remainingSeconds: 25 * 60,
  intervalId: null,
};

// --- 时长配置（分钟） ---
const durations = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
};

// --- 进度环周长 ---
const CIRCLE_CIRCUMFERENCE = 2 * Math.PI * 90; // ~565.49

// ==================== 持久化 ====================

function getStorageKey(key) {
  return `pomodoro_${key}`;
}

function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(getStorageKey(key));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function saveToStorage(key, value) {
  try {
    localStorage.setItem(getStorageKey(key), JSON.stringify(value));
  } catch { /* ignore quota errors */ }
}

function getTodayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// --- 设置持久化 ---
function loadDurations() {
  const saved = loadFromStorage('durations', null);
  if (saved && typeof saved.focus === 'number') {
    durations.focus = saved.focus;
    durations.shortBreak = saved.shortBreak;
    durations.longBreak = saved.longBreak;
  }
  syncInputsFromDurations();
}

function saveDurations() {
  saveToStorage('durations', { ...durations });
}

function syncInputsFromDurations() {
  focusDurationInput.value = durations.focus;
  shortBreakDurationInput.value = durations.shortBreak;
  longBreakDurationInput.value = durations.longBreak;
}

// --- 统计持久化 ---
function getTodayStats() {
  const today = getTodayString();
  const saved = loadFromStorage('stats', null);
  if (saved && saved.date === today) {
    return { count: saved.count || 0, minutes: saved.minutes || 0 };
  }
  return { count: 0, minutes: 0 };
}

function saveTodayStats(count, minutes) {
  saveToStorage('stats', { date: getTodayString(), count, minutes });
}

// ==================== 计时器 ====================

function updateDisplay() {
  const mins = Math.floor(state.remainingSeconds / 60);
  const secs = state.remainingSeconds % 60;
  timerText.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  // 更新进度环
  const progress = 1 - (state.remainingSeconds / state.totalSeconds);
  progressFill.style.strokeDashoffset = CIRCLE_CIRCUMFERENCE * (1 - progress);

  // 更新托盘
  if (window.pomodoroAPI) {
    const label = state.mode === 'focus' ? '专注中' : '休息中';
    window.pomodoroAPI.updateTray(
      `🍅 番茄钟 - ${label} (${timerText.textContent})`,
      state.mode !== 'focus'
    );
  }
}

function updateTimerLabel() {
  switch (state.status) {
    case STATE.IDLE:
      timerLabel.textContent = '准备开始';
      break;
    case STATE.RUNNING:
      timerLabel.textContent = state.mode === 'focus' ? '🔥 专注中...' : '☕ 休息中...';
      break;
    case STATE.PAUSED:
      timerLabel.textContent = '⏸️ 已暂停';
      break;
  }
}

function updateButtonStates() {
  switch (state.status) {
    case STATE.IDLE:
      startBtn.textContent = '开始';
      startBtn.classList.remove('paused-state');
      resetBtn.disabled = true;
      break;
    case STATE.RUNNING:
      startBtn.textContent = '暂停';
      startBtn.classList.remove('paused-state');
      resetBtn.disabled = false;
      break;
    case STATE.PAUSED:
      startBtn.textContent = '继续';
      startBtn.classList.add('paused-state');
      resetBtn.disabled = false;
      break;
  }
  updateTimerLabel();
}

function setModeActiveButton() {
  modeButtons.forEach(btn => {
    btn.classList.remove('active', 'break-active');
    if (btn.dataset.mode === state.mode) {
      btn.classList.add('active');
      if (state.mode !== 'focus') {
        btn.classList.add('break-active');
      }
    }
  });
}

function applyMode() {
  state.totalSeconds = durations[state.mode] * 60;
  state.remainingSeconds = state.totalSeconds;
  state.status = STATE.IDLE;

  // 更新进度环颜色
  const isFocus = state.mode === 'focus';
  progressFill.style.stroke = isFocus ? '#ff6b6b' : '#51cf66';

  updateDisplay();
  updateButtonStates();
  setModeActiveButton();
}

function startTimer() {
  if (state.status === STATE.RUNNING) return;

  state.status = STATE.RUNNING;
  updateButtonStates();

  state.intervalId = setInterval(() => {
    state.remainingSeconds--;

    if (state.remainingSeconds <= 0) {
      state.remainingSeconds = 0;
      updateDisplay();
      onTimerComplete();
    } else {
      updateDisplay();
    }
  }, 1000);
}

function pauseTimer() {
  if (state.status !== STATE.RUNNING) return;

  state.status = STATE.PAUSED;
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  updateButtonStates();
  updateDisplay();
}

function resetTimer() {
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  state.remainingSeconds = state.totalSeconds;
  state.status = STATE.IDLE;
  updateDisplay();
  updateButtonStates();
}

function onTimerComplete() {
  // 停止计时器
  if (state.intervalId) {
    clearInterval(state.intervalId);
    state.intervalId = null;
  }
  state.status = STATE.IDLE;

  // 播放音效
  playCompletionSound();

  // 桌面通知
  const isFocus = state.mode === 'focus';
  const title = isFocus ? '🍅 专注时间结束！' : '☕ 休息时间结束！';
  const body = isFocus ? '干得好！休息一下吧~' : '休息够了，开始新的番茄吧！';
  if (window.pomodoroAPI) {
    window.pomodoroAPI.sendNotification(title, body);
    window.pomodoroAPI.flashFrame();
  }

  // 更新统计（只有专注模式完成才算）
  if (isFocus) {
    const stats = getTodayStats();
    stats.count++;
    stats.minutes += state.totalSeconds / 60;
    saveTodayStats(stats.count, stats.minutes);
    updateStatsDisplay();
  }

  // 自动切换到下一个模式
  if (isFocus) {
    // 每 4 个番茄后长休，否则短休
    const stats = getTodayStats();
    state.mode = (stats.count > 0 && stats.count % 4 === 0) ? 'longBreak' : 'shortBreak';
  } else {
    state.mode = 'focus';
  }
  applyMode();
}

// ==================== 音效（Web Audio API） ====================

function playCompletionSound() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    const now = audioCtx.currentTime;

    // 简单的三音叮咚声
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);

      osc.type = 'sine';
      osc.frequency.value = freq;

      const startTime = now + i * 0.15;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.3, startTime + 0.05);
      gain.gain.linearRampToValueAtTime(0, startTime + 0.3);

      osc.start(startTime);
      osc.stop(startTime + 0.35);
    });
  } catch {
    // 静默失败，不影响核心功能
  }
}

// ==================== 统计显示 ====================

function updateStatsDisplay() {
  const stats = getTodayStats();
  todayCount.textContent = stats.count;
  todayMinutes.textContent = stats.minutes;
}

// ==================== 事件处理 ====================

startBtn.addEventListener('click', () => {
  switch (state.status) {
    case STATE.IDLE:
      startTimer();
      break;
    case STATE.RUNNING:
      pauseTimer();
      break;
    case STATE.PAUSED:
      startTimer();
      break;
  }
});

resetBtn.addEventListener('click', () => {
  resetTimer();
});

closeBtn.addEventListener('click', () => {
  window.close();
});

// 模式切换
modeButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.status === STATE.RUNNING) {
      // 运行中切换需确认
      if (!confirm('切换模式将重置当前计时，确定吗？')) return;
    }
    state.mode = btn.dataset.mode;
    resetTimer();
    applyMode();
  });
});

// 设置面板
settingsToggle.addEventListener('click', () => {
  settingsPanel.classList.toggle('visible');
  loadDurations();
});

saveSettingsBtn.addEventListener('click', () => {
  const focusVal = parseInt(focusDurationInput.value, 10);
  const shortVal = parseInt(shortBreakDurationInput.value, 10);
  const longVal = parseInt(longBreakDurationInput.value, 10);

  if (isNaN(focusVal) || focusVal < 1 || focusVal > 120) {
    alert('专注时长请输入 1-120 之间的数字');
    return;
  }
  if (isNaN(shortVal) || shortVal < 1 || shortVal > 30) {
    alert('短休时长请输入 1-30 之间的数字');
    return;
  }
  if (isNaN(longVal) || longVal < 1 || longVal > 60) {
    alert('长休时长请输入 1-60 之间的数字');
    return;
  }

  durations.focus = focusVal;
  durations.shortBreak = shortVal;
  durations.longBreak = longVal;
  saveDurations();

  // 如果当前是空闲状态，立即更新计时器
  if (state.status === STATE.IDLE) {
    state.totalSeconds = durations[state.mode] * 60;
    state.remainingSeconds = state.totalSeconds;
    updateDisplay();
  }

  settingsPanel.classList.remove('visible');
});

// 托盘事件
if (window.pomodoroAPI) {
  window.pomodoroAPI.onTrayToggle(() => {
    if (state.status === STATE.RUNNING) {
      pauseTimer();
    } else {
      startTimer();
    }
  });

  window.pomodoroAPI.onTrayReset(() => {
    resetTimer();
  });
}

// ==================== 初始化 ====================

function init() {
  // 加载设置
  loadDurations();
  // 加载统计
  updateStatsDisplay();
  // 应用默认模式
  state.totalSeconds = durations[state.mode] * 60;
  state.remainingSeconds = state.totalSeconds;
  updateDisplay();
  updateButtonStates();
  setModeActiveButton();
}

init();
