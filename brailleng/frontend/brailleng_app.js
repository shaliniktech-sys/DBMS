/**
 * BRAILLENG - Braille-English Neural Bridge & ESP32 IoT Terminal Controller
 * Full-featured controller for the Landing Page, Auth Portal, Live Messaging,
 * 6-Servo Mechanical Cell (GPIO 13, 14, 27, 26, 25, 33), 9 Hardware Buttons,
 * and AI Vision Sensory Transducer.
 */

// ----------------------------------------------------------------------------
// 1. BRAILLE LOOKUP TABLE & UTILITIES
// ----------------------------------------------------------------------------
const BRAILLE_MAP = {
  'a': { braille: '⠁', dots: [1] },
  'b': { braille: '⠃', dots: [1, 2] },
  'c': { braille: '⠉', dots: [1, 4] },
  'd': { braille: '⠙', dots: [1, 4, 5] },
  'e': { braille: '⠑', dots: [1, 5] },
  'f': { braille: '⠋', dots: [1, 2, 4] },
  'g': { braille: '⠛', dots: [1, 2, 4, 5] },
  'h': { braille: '⠓', dots: [1, 2, 5] },
  'i': { braille: '⠊', dots: [2, 4] },
  'j': { braille: '⠚', dots: [2, 4, 5] },
  'k': { braille: '⠅', dots: [1, 3] },
  'l': { braille: '⠇', dots: [1, 2, 3] },
  'm': { braille: '⠍', dots: [1, 3, 4] },
  'n': { braille: '⠝', dots: [1, 3, 4, 5] },
  'o': { braille: '⠕', dots: [1, 3, 5] },
  'p': { braille: '⠏', dots: [1, 2, 3, 4] },
  'q': { braille: '⠟', dots: [1, 2, 3, 4, 5] },
  'r': { braille: '⠗', dots: [1, 2, 3, 5] },
  's': { braille: '⠎', dots: [2, 3, 4] },
  't': { braille: '⠞', dots: [2, 3, 4, 5] },
  'u': { braille: '⠥', dots: [1, 3, 6] },
  'v': { braille: '⠧', dots: [1, 2, 3, 6] },
  'w': { braille: '⠺', dots: [2, 4, 5, 6] },
  'x': { braille: '⠭', dots: [1, 3, 4, 6] },
  'y': { braille: '⠽', dots: [1, 3, 4, 5, 6] },
  'z': { braille: '⠵', dots: [1, 3, 5, 6] },

  '1': { braille: '⠂', dots: [2] },
  '2': { braille: '⠆', dots: [2, 3] },
  '3': { braille: '⠒', dots: [2, 5] },
  '4': { braille: '⠲', dots: [2, 5, 6] },
  '5': { braille: '⠢', dots: [2, 6] },
  '6': { braille: '⠖', dots: [2, 3, 5] },
  '7': { braille: '⠶', dots: [2, 3, 5, 6] },
  '8': { braille: '⠦', dots: [2, 3, 6] },
  '9': { braille: '⠔', dots: [3, 5] },
  '0': { braille: '⠴', dots: [3, 5, 6] },
  ' ': { braille: '⠀', dots: [] }
};

function englishToBraille(text) {
  if (!text) return '';
  return text.toLowerCase().split('').map(c => BRAILLE_MAP[c]?.braille || '⠿').join('');
}

// ----------------------------------------------------------------------------
// 2. AUDIO SYNTHESIS & SPEECH TTS
// ----------------------------------------------------------------------------
let isMuted = false;

function playPinClick(freq = 880) {
  if (isMuted) return;
  if (window.OculusAudio) {
    window.OculusAudio.playSoftTap(freq);
  }
}

function playLaserSendChime() {
  if (isMuted) return;
  if (window.OculusAudio) {
    window.OculusAudio.playCelestialChime();
  }
}

function toggleMute() {
  isMuted = !isMuted;
  const icon = document.getElementById('mute-icon');
  const btn = document.getElementById('mute-toggle-btn');
  if (isMuted) {
    icon.setAttribute('data-lucide', 'volume-x');
    btn.classList.replace('text-emerald-400', 'text-slate-500');
  } else {
    icon.setAttribute('data-lucide', 'volume-2');
    btn.classList.replace('text-slate-500', 'text-emerald-400');
    playPinClick(1100);
  }
  lucide.createIcons();
}

function speakText(text) {
  if (window.OculusAudio) {
    window.OculusAudio.speakText(text);
  }
}

// ----------------------------------------------------------------------------
// 3. PERSISTENCE & DATA MANAGEMENT
// ----------------------------------------------------------------------------
const STORAGE_KEY_AUTH = 'brailleng_auth_state_v2';
const STORAGE_KEY_CONTACTS = 'brailleng_contacts_v2';
const STORAGE_KEY_MESSAGES = 'brailleng_messages_v2';
const STORAGE_KEY_TELEMETRY = 'brailleng_telemetry_v2';

let isLoggedIn = false;
let currentUser = {
  name: 'Dr. Kabir Roy',
  email: 'kabir.tech@brailleng.org',
  role: 'Non-Blind Tech Operator',
  stationId: 'ESP32-STATION-CELL-01'
};

try {
  const savedAuth = localStorage.getItem(STORAGE_KEY_AUTH);
  if (savedAuth) {
    const parsed = JSON.parse(savedAuth);
    isLoggedIn = Boolean(parsed.isLoggedIn);
    if (parsed.user) currentUser = parsed.user;
  }
} catch (e) {}

const DEFAULT_CONTACTS = [
  {
    id: 'contact-aarav',
    name: 'Aarav Sharma',
    role: 'Student & Braille Tech Tester',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
    status: 'online',
    hardware: {
      deviceId: 'ESP32-CELL-ALPHA-01',
      hardwareType: 'ESP32 6-Servo Cell',
      ipAddress: '192.168.1.142',
      signalStrength: 96,
      batteryPercent: 92
    }
  },
  {
    id: 'contact-priya',
    name: 'Priya Nair',
    role: 'Language Specialist',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=150&q=80',
    status: 'online',
    hardware: {
      deviceId: 'ESP32-HAPTIC-3310',
      hardwareType: 'ESP32 6-Servo Cell',
      ipAddress: '192.168.1.189',
      signalStrength: 88,
      batteryPercent: 78
    }
  },
  {
    id: 'contact-rohan',
    name: 'Rohan Verma',
    role: 'Software Engineer',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
    status: 'busy',
    hardware: {
      deviceId: 'ESP32-CELL-7744',
      hardwareType: 'ESP32 6-Servo Cell',
      ipAddress: '192.168.1.95',
      signalStrength: 72,
      batteryPercent: 48
    }
  }
];

const DEFAULT_MESSAGES = {
  'contact-aarav': [
    {
      id: 'm-1',
      sender: 'user',
      englishText: 'Hello Aarav! How is the ESP32 6-servo Braille cell feeling today?',
      brailleUnicode: englishToBraille('Hello Aarav! How is the ESP32 6-servo Braille cell feeling today?'),
      timestamp: '11:42 AM',
      status: 'tactile_rendered',
      isIotHardwareEvent: false
    },
    {
      id: 'm-2',
      sender: 'blind_pi',
      englishText: 'Hi Kabir! The 6 servos are moving smoothly. I can feel the raised tactile pins clearly at 110 degrees.',
      brailleUnicode: englishToBraille('Hi Kabir! The 6 servos are moving smoothly. I can feel the raised tactile pins clearly at 110 degrees.'),
      timestamp: '11:43 AM',
      status: 'read',
      isIotHardwareEvent: true,
      iotMeta: { rawGpioCode: 'ESP32:SERVOS_ACTUATED' }
    }
  ]
};

const DEFAULT_TELEMETRY = [
  {
    id: 'tel-1',
    timestamp: '12:31:02',
    event: 'ESP32_HEARTBEAT',
    payload: 'Wi-Fi "iPhone" Connected (IP 192.168.1.142). 6 Servos Calibrated (20°/110°).',
    severity: 'success'
  },
  {
    id: 'tel-2',
    timestamp: '12:31:18',
    event: 'BUTTON_PRESS',
    payload: 'Hardware Pushbutton: Btn 6 (GPIO 15) -> "HI"',
    severity: 'info'
  }
];

let contacts = [];
let messages = {};
let telemetryLogs = [];
let activeContactId = null;

try {
  const sc = localStorage.getItem(STORAGE_KEY_CONTACTS);
  contacts = sc ? JSON.parse(sc) : DEFAULT_CONTACTS;
} catch (e) { contacts = DEFAULT_CONTACTS; }

try {
  const sm = localStorage.getItem(STORAGE_KEY_MESSAGES);
  messages = sm ? JSON.parse(sm) : DEFAULT_MESSAGES;
} catch (e) { messages = DEFAULT_MESSAGES; }

try {
  const st = localStorage.getItem(STORAGE_KEY_TELEMETRY);
  telemetryLogs = st ? JSON.parse(st) : DEFAULT_TELEMETRY;
} catch (e) { telemetryLogs = DEFAULT_TELEMETRY; }

activeContactId = contacts.length > 0 ? contacts[0].id : null;

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY_AUTH, JSON.stringify({ isLoggedIn, user: currentUser }));
    localStorage.setItem(STORAGE_KEY_CONTACTS, JSON.stringify(contacts));
    localStorage.setItem(STORAGE_KEY_MESSAGES, JSON.stringify(messages));
    localStorage.setItem(STORAGE_KEY_TELEMETRY, JSON.stringify(telemetryLogs));
  } catch (e) {
    console.error('Storage error', e);
  }
}

// ----------------------------------------------------------------------------
// 4. NAVIGATION & AUTHENTICATION GATING
// ----------------------------------------------------------------------------
let currentView = 'landing';

function updateNavbarAuthUI() {
  const container = document.getElementById('navbar-auth-actions');
  const lockBadge = document.getElementById('nav-dash-lock-badge');

  if (isLoggedIn) {
    if (lockBadge) lockBadge.remove();
    container.innerHTML = `
      <div class="flex items-center gap-2 pl-2 border-l border-slate-800">
        <div class="w-8 h-8 rounded-lg bg-emerald-950 border border-emerald-500/50 flex items-center justify-center text-emerald-300 font-mono text-xs">
          ${currentUser.name.slice(0, 2).toUpperCase()}
        </div>
        <div class="hidden sm:block text-left font-mono">
          <div class="text-xs font-medium text-slate-200 leading-tight">${currentUser.name}</div>
          <div class="text-[10px] text-emerald-400 leading-tight">Operator (Logged In)</div>
        </div>
        <button onclick="handleLogout()" title="Lock / Logout Terminal" class="ml-1 p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition-colors cursor-pointer">
          <i data-lucide="log-out" class="w-4 h-4"></i>
        </button>
      </div>
    `;
  } else {
    container.innerHTML = `
      <button onclick="navigateTo('auth')" class="relative px-4 py-2 rounded-xl text-xs font-mono font-semibold tracking-wide overflow-hidden border border-emerald-400/50 bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-amber-500/20 hover:border-emerald-300 transition-all glow-green cursor-pointer">
        <span class="relative z-10 flex items-center gap-2 text-emerald-200">
          <span>Sign In</span>
          <i data-lucide="lock" class="w-3.5 h-3.5"></i>
        </span>
      </button>
    `;
  }
  lucide.createIcons();
}

function attemptEnterDashboard() {
  if (!isLoggedIn) {
    playPinClick(600);
    const alertBox = document.getElementById('auth-alert-box');
    if (alertBox) alertBox.classList.remove('hidden');
    navigateTo('auth');
  } else {
    navigateTo('dashboard');
  }
}

function navigateTo(view) {
  if (view === 'dashboard' && !isLoggedIn) {
    const alertBox = document.getElementById('auth-alert-box');
    if (alertBox) alertBox.classList.remove('hidden');
    view = 'auth';
  }

  playPinClick(1000);
  currentView = view;

  document.getElementById('page-landing').classList.toggle('hidden', view !== 'landing');
  document.getElementById('page-auth').classList.toggle('hidden', view !== 'auth');
  document.getElementById('page-dashboard').classList.toggle('hidden', view !== 'dashboard');

  const btnLanding = document.getElementById('nav-btn-landing');
  const btnAuth = document.getElementById('nav-btn-auth');
  const btnDash = document.getElementById('nav-btn-dashboard');

  const activeClass = 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 glow-green';
  const inactiveClass = 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50';

  if (btnLanding) btnLanding.className = `px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all duration-200 flex items-center gap-2 ${view === 'landing' ? activeClass : inactiveClass}`;
  if (btnAuth) btnAuth.className = `px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all duration-200 flex items-center gap-2 ${view === 'auth' ? activeClass : inactiveClass}`;
  if (btnDash) btnDash.className = `px-4 py-2 rounded-lg text-xs font-mono font-medium transition-all duration-200 flex items-center gap-2 ${view === 'dashboard' ? activeClass : inactiveClass}`;

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (view === 'dashboard') {
    renderDashboard();
  }
  lucide.createIcons();
}

let currentAuthMode = 'signin';
let backendConnected = false;
let clientWebSocket = null;

function formatBackendTime(isoStr) {
  if (!isoStr) return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function updateEspStatusPill(connected, deviceId = '') {
  const pill = document.getElementById('nav-esp-status');
  if (!pill) return;
  if (connected) {
    pill.innerText = deviceId ? `ESP32 (${deviceId}): ONLINE` : 'ESP32 (iPhone): SYNCED';
  } else {
    pill.innerText = 'ESP32 (iPhone): STANDBY';
  }
}

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  let data = null;
  try {
    data = await res.json();
  } catch (e) {}
  if (!res.ok) {
    const err = new Error((data && data.detail) || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function syncBackendContacts() {
  try {
    const data = await apiJson('/api/contacts');
    const backendContacts = (data.contacts || []).map((c, idx) => ({
      id: `conv-${c.conversation_id}`,
      conversation_id: c.conversation_id,
      user_id: c.id,
      name: c.name || 'Blind Companion',
      role: c.role === 'blind' ? 'Blind Companion (ESP32 Cell)' : 'Sighted Operator',
      avatar: DEFAULT_CONTACTS[idx % DEFAULT_CONTACTS.length].avatar,
      status: 'online',
      hardware: {
        deviceId: 'ESP32-BRAILLE-01',
        hardwareType: 'ESP32 6-Servo Cell',
        ipAddress: localStorage.getItem('oculus_esp32_ip') || 'Wi-Fi WebSocket',
        signalStrength: 96,
        batteryPercent: 92
      }
    }));

    if (backendContacts.length > 0) {
      const localOnly = contacts.filter(c => !c.conversation_id);
      contacts = [...backendContacts, ...localOnly];
      if (!activeContactId || !contacts.some(c => c.id === activeContactId)) {
        activeContactId = contacts[0].id;
      }
      saveState();
      await syncBackendMessages(activeContactId);
    }
  } catch (e) {
    console.warn('Backend contacts sync skipped:', e.message);
  }
}

async function syncBackendMessages(contactId) {
  const contact = contacts.find(c => c.id === contactId);
  if (!contact || !contact.conversation_id) return;
  try {
    const data = await apiJson(`/api/messages/${contact.conversation_id}`);
    messages[contactId] = (data.messages || []).map(m => ({
      id: `db-${m.id}`,
      dbId: m.id,
      sender: m.sender_role === 'blind' ? 'blind_pi' : 'user',
      englishText: m.content,
      brailleUnicode: englishToBraille(m.content),
      timestamp: formatBackendTime(m.created_at),
      status: m.status || 'sent',
      isIotHardwareEvent: m.sender_role === 'blind',
      iotMeta: m.sender_role === 'blind' ? { rawGpioCode: `ESP32:${(m.message_type || 'braille').toUpperCase()}` } : undefined
    }));
    saveState();
    if (currentView === 'dashboard') {
      renderActiveChat();
      lucide.createIcons();
    }
  } catch (e) {
    console.warn('Backend messages sync skipped:', e.message);
  }
}

function connectClientWebSocket() {
  if (window.location.protocol === 'file:') return;
  if (clientWebSocket && (clientWebSocket.readyState === WebSocket.OPEN || clientWebSocket.readyState === WebSocket.CONNECTING)) {
    return;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const wsUrl = `${proto}//${window.location.host}/ws/client`;
  try {
    clientWebSocket = new WebSocket(wsUrl);
    clientWebSocket.onopen = () => {
      backendConnected = true;
    };
    clientWebSocket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'device_status') {
          updateEspStatusPill(Boolean(data.connected), data.device_id || '');
          telemetryLogs.unshift({
            id: `tel-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            event: data.connected ? 'ESP32_ONLINE' : 'ESP32_OFFLINE',
            payload: `Device ${data.device_id || 'ESP32'} is ${data.connected ? 'connected via WebSocket' : 'disconnected'}.`,
            severity: data.connected ? 'success' : 'info'
          });
          if (telemetryLogs.length > 20) telemetryLogs.pop();
          if (currentView === 'dashboard') renderTelemetryLogs();
        } else if (data.type === 'new_message' && data.message) {
          const m = data.message;
          const targetContact = contacts.find(c => c.conversation_id === m.conversation_id);
          if (targetContact) {
            if (!messages[targetContact.id]) messages[targetContact.id] = [];
            const exists = messages[targetContact.id].some(x => x.dbId === m.id);
            if (!exists) {
              messages[targetContact.id].push({
                id: `db-${m.id}`,
                dbId: m.id,
                sender: m.sender_role === 'blind' ? 'blind_pi' : 'user',
                englishText: m.content,
                brailleUnicode: englishToBraille(m.content),
                timestamp: formatBackendTime(m.created_at),
                status: m.status || 'sent',
                isIotHardwareEvent: m.sender_role === 'blind',
                iotMeta: m.sender_role === 'blind' ? { rawGpioCode: `ESP32:${(m.message_type || 'braille').toUpperCase()}` } : undefined
              });
              saveState();
              if (m.sender_role === 'blind') {
                playLaserSendChime();
                speakText(m.content);
              }
              if (currentView === 'dashboard' && activeContactId === targetContact.id) {
                renderActiveChat();
                lucide.createIcons();
              }
            }
          }
        } else if (data.type === 'display_progress') {
          telemetryLogs.unshift({
            id: `tel-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            event: 'ESP32_CELL_PROGRESS',
            payload: `Cell ${(data.current_index || 0) + 1}/${data.total_chars || 1} ('${data.current_char || ''}') -> ${data.status || 'displaying'}`,
            severity: 'info'
          });
          if (telemetryLogs.length > 20) telemetryLogs.pop();
          if (currentView === 'dashboard') renderTelemetryLogs();
        }
      } catch (err) {
        console.warn('WS parse error:', err);
      }
    };
    clientWebSocket.onclose = () => {
      clientWebSocket = null;
    };
  } catch (e) {}
}

async function initBackendSession() {
  if (window.location.protocol === 'file:') return;
  try {
    const me = await apiJson('/api/auth/me');
    if (me && me.user) {
      isLoggedIn = true;
      currentUser = {
        ...currentUser,
        id: me.user.id,
        name: me.user.name,
        email: me.user.email,
        role: me.user.role
      };
      backendConnected = true;
      saveState();
      updateNavbarAuthUI();
      await syncBackendContacts();
      const status = await apiJson('/api/device/status').catch(() => null);
      if (status) updateEspStatusPill(Boolean(status.connected), status.device_id || '');
      connectClientWebSocket();
    }
  } catch (e) {
    // Not logged in on backend yet; keep current state
  }
}

function handleLogout() {
  playPinClick(600);
  if (window.location.protocol !== 'file:') {
    fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  }
  if (clientWebSocket) {
    clientWebSocket.close();
    clientWebSocket = null;
  }
  isLoggedIn = false;
  saveState();
  updateNavbarAuthUI();
  navigateTo('auth');
}

// ----------------------------------------------------------------------------
// 5. LANDING PAGE LIVE TRANSLATOR
// ----------------------------------------------------------------------------
function renderBrailleCellHTML(dots = [], char = '', braille = '') {
  const renderDot = (num) => {
    const isActive = dots.includes(num);
    return `
      <div class="relative rounded-full transition-all duration-300 flex items-center justify-center w-3.5 h-3.5 ${
        isActive ? 'pin-active scale-105' : 'bg-slate-800/80 border border-slate-700/60'
      }">
        ${isActive ? '<span class="w-1 h-1 rounded-full bg-white animate-pulse"></span>' : ''}
      </div>
    `;
  };

  return `
    <div class="inline-flex flex-col items-center glass-panel rounded-xl border border-emerald-500/20 p-2.5 backdrop-blur-md">
      <div class="grid grid-cols-2 gap-x-3 gap-y-2">
        <div class="flex flex-col gap-2 items-center">
          ${renderDot(1)}
          ${renderDot(2)}
          ${renderDot(3)}
        </div>
        <div class="flex flex-col gap-2 items-center">
          ${renderDot(4)}
          ${renderDot(5)}
          ${renderDot(6)}
        </div>
      </div>
      ${(char || braille) ? `
        <div class="mt-2 text-center border-t border-slate-700/40 pt-1 w-full flex items-center justify-between px-1 text-[10px] font-mono">
          <span class="text-emerald-400 font-bold uppercase">'${char}'</span>
          <span class="text-amber-400 font-bold">${braille}</span>
        </div>
      ` : ''}
    </div>
  `;
}

function handleLandingDemoInput(text) {
  playPinClick(900);
  const charCount = document.getElementById('landing-demo-charcount');
  if (charCount) charCount.innerText = `${text.length}/10`;
  const brailleStr = englishToBraille(text);
  const demoBraille = document.getElementById('landing-demo-braille');
  if (demoBraille) demoBraille.innerText = brailleStr || '⠀';

  const container = document.getElementById('landing-cells-container');
  if (container) {
    container.innerHTML = '';
    (text || 'A').split('').forEach(char => {
      const map = BRAILLE_MAP[char.toLowerCase()] || { braille: '⠿', dots: [1,2,3,4,5,6] };
      container.innerHTML += renderBrailleCellHTML(map.dots, char, map.braille);
    });
  }
}

function switchLandingDemoTab(tab) {
  playPinClick(800);
  ['matrix', 'hardware', 'iotflow'].forEach(t => {
    const panel = document.getElementById(`landing-panel-${t}`);
    const btn = document.getElementById(`landing-tab-${t}`);
    if (panel) panel.classList.toggle('hidden', t !== tab);
    if (btn) {
      if (t === tab) {
        btn.className = 'px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40';
      } else {
        btn.className = 'px-3 py-1 rounded-lg text-slate-400 hover:text-slate-200';
      }
    }
  });
}

// ----------------------------------------------------------------------------
// 6. AUTHENTICATION PAGE LOGIC
// ----------------------------------------------------------------------------
function setAuthTab(mode) {
  currentAuthMode = mode;
  playPinClick(750);
  const btnIn = document.getElementById('auth-tab-signin');
  const btnUp = document.getElementById('auth-tab-signup');
  const groupName = document.getElementById('auth-group-name');
  const submitText = document.getElementById('auth-submit-btn-text');

  if (mode === 'signin') {
    if (btnIn) btnIn.className = 'py-2.5 rounded-lg font-semibold bg-gradient-to-r from-emerald-500/20 to-teal-500/20 text-emerald-300 border border-emerald-500/40 glow-green cursor-pointer';
    if (btnUp) btnUp.className = 'py-2.5 rounded-lg font-semibold text-slate-400 hover:text-slate-200 cursor-pointer';
    if (groupName) groupName.classList.add('hidden');
    if (submitText) submitText.innerText = 'ENTER MESSAGING CONSOLE';
  } else {
    if (btnUp) btnUp.className = 'py-2.5 rounded-lg font-semibold bg-gradient-to-r from-amber-500/20 to-red-500/20 text-amber-300 border border-amber-500/40 glow-sun cursor-pointer';
    if (btnIn) btnIn.className = 'py-2.5 rounded-lg font-semibold text-slate-400 hover:text-slate-200 cursor-pointer';
    if (groupName) groupName.classList.remove('hidden');
    if (submitText) submitText.innerText = 'INITIALIZE STATION CREDENTIALS';
  }
}

async function fillQuickDemo(type) {
  playPinClick(1000);
  if (type === 'operator') {
    currentUser = {
      name: 'Dr. Kabir Roy',
      email: 'kabir.tech@brailleng.org',
      role: 'Lab Tech Operator (Non-Blind)',
      stationId: 'ESP32-STATION-CELL-01'
    };
  } else {
    currentUser = {
      name: 'Ananya Sen',
      email: 'ananya.volunteer@assistive.org',
      role: 'Vision Companion',
      stationId: 'ESP32-STATION-VOLUNTEER'
    };
  }

  if (window.location.protocol !== 'file:') {
    const demoPass = 'brailleng-demo-pass';
    try {
      const res = await apiJson('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: currentUser.email, password: demoPass })
      });
      if (res && res.user) currentUser = { ...currentUser, ...res.user };
    } catch (loginErr) {
      try {
        const reg = await apiJson('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name: currentUser.name, email: currentUser.email, password: demoPass })
        });
        if (reg && reg.user) currentUser = { ...currentUser, ...reg.user };
      } catch (regErr) {
        console.warn('Demo backend auth fallback:', regErr.message);
      }
    }
    await syncBackendContacts();
    connectClientWebSocket();
  }

  isLoggedIn = true;
  saveState();
  updateNavbarAuthUI();
  playLaserSendChime();
  navigateTo('dashboard');
}

async function handleAuthSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const station = document.getElementById('auth-station').value;
  const customName = document.getElementById('auth-name').value.trim();
  const alertBox = document.getElementById('auth-alert-box');

  if (window.location.protocol !== 'file:') {
    try {
      const endpoint = currentAuthMode === 'signup' ? '/api/auth/register' : '/api/auth/login';
      const payload = currentAuthMode === 'signup'
        ? { name: customName || email.split('@')[0], email, password }
        : { email, password };
      const res = await apiJson(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      if (res && res.user) {
        currentUser = {
          ...currentUser,
          id: res.user.id,
          name: res.user.name,
          email: res.user.email,
          role: res.user.role,
          stationId: station
        };
        if (alertBox) alertBox.classList.add('hidden');
        await syncBackendContacts();
        connectClientWebSocket();
      }
    } catch (err) {
      if (currentAuthMode === 'signin' && (email === 'kabir.tech@brailleng.org' || email === 'ananya.volunteer@assistive.org')) {
        return fillQuickDemo(email.includes('ananya') ? 'volunteer' : 'operator');
      }
      if (alertBox) {
        alertBox.classList.remove('hidden');
        const span = alertBox.querySelector('span');
        if (span) span.innerText = err.message || 'Authentication failed';
      }
      return;
    }
  } else {
    currentUser = {
      name: customName || (email.includes('ananya') ? 'Ananya Sen' : 'Dr. Kabir Roy'),
      email,
      role: 'Non-Blind Operator',
      stationId: station
    };
  }

  isLoggedIn = true;
  saveState();
  updateNavbarAuthUI();
  playLaserSendChime();
  navigateTo('dashboard');
}

// ----------------------------------------------------------------------------
// 7. DASHBOARD & MESSAGING AREA LOGIC
// ----------------------------------------------------------------------------
function renderDashboard() {
  renderContactsList();
  renderActiveChat();
  renderTelemetryLogs();
  lucide.createIcons();
}

function renderContactsList(filterText = '') {
  const container = document.getElementById('contacts-list');
  const badge = document.getElementById('contact-count-badge');
  if (badge) badge.innerText = `${contacts.length} Paired`;

  const filtered = contacts.filter(c => 
    c.name.toLowerCase().includes(filterText.toLowerCase()) ||
    c.hardware.deviceId.toLowerCase().includes(filterText.toLowerCase())
  );

  if (!container) return;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="p-6 text-center text-xs font-mono text-slate-500 space-y-2">
        <i data-lucide="radio" class="w-8 h-8 mx-auto text-slate-700 animate-pulse"></i>
        <p>No paired hardware nodes found.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = filtered.map(contact => {
    const isActive = contact.id === activeContactId;
    return `
      <div onclick="selectContact('${contact.id}')" class="group relative p-3 rounded-2xl cursor-pointer transition-all duration-200 flex flex-col gap-2 ${
        isActive
          ? 'bg-gradient-to-r from-emerald-950/70 via-slate-900/90 to-teal-950/40 border border-emerald-500/50 glow-green shadow-md'
          : 'bg-slate-900/40 hover:bg-slate-800/60 border border-slate-800/60 hover:border-emerald-500/30'
      }">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5 min-w-0">
            <div class="relative flex-shrink-0">
              <img src="${contact.avatar}" class="w-10 h-10 rounded-xl object-cover border border-emerald-500/30">
              <span class="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-slate-950 ${
                contact.status === 'online' ? 'bg-emerald-400' : 'bg-amber-400'
              }"></span>
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="font-semibold text-xs text-white truncate font-sans">${contact.name}</span>
                <span class="text-[10px] px-1 rounded bg-slate-800 text-slate-400 font-mono">Blind</span>
              </div>
              <div class="text-[11px] text-slate-400 truncate font-mono">${contact.role}</div>
            </div>
          </div>

          <button onclick="handleDeleteContact('${contact.id}', event)" title="Disconnect & Remove Pair" class="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition-opacity cursor-pointer">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </div>

        <div class="flex items-center justify-between pt-1 border-t border-slate-800/60 font-mono text-[10px] text-slate-400">
          <div class="flex items-center gap-1 text-emerald-400 truncate">
            <i data-lucide="cpu" class="w-3 h-3 flex-shrink-0"></i>
            <span class="truncate">${contact.hardware.deviceId}</span>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <span class="text-emerald-400 flex items-center gap-0.5">
              <i data-lucide="wifi" class="w-3 h-3"></i>${contact.hardware.signalStrength}%
            </span>
            <span class="text-amber-400 flex items-center gap-0.5">
              <i data-lucide="battery" class="w-3 h-3"></i>${contact.hardware.batteryPercent}%
            </span>
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function selectContact(id) {
  playPinClick(800);
  activeContactId = id;
  renderContactsList();
  renderActiveChat();
  lucide.createIcons();
  syncBackendMessages(id);
}

function handleFilterContacts(val) {
  renderContactsList(val);
  lucide.createIcons();
}

function handleDeleteContact(id, e) {
  e.stopPropagation();
  playPinClick(600);
  if (confirm('Disconnect and remove this ESP32 pairing?')) {
    contacts = contacts.filter(c => c.id !== id);
    delete messages[id];
    if (activeContactId === id) {
      activeContactId = contacts.length > 0 ? contacts[0].id : null;
    }
    saveState();
    renderDashboard();
  }
}

function renderActiveChat() {
  const contact = contacts.find(c => c.id === activeContactId);
  const msgBox = document.getElementById('messages-container');

  if (!contact) {
    document.getElementById('chat-name').innerText = 'No Active Contact';
    if (msgBox) {
      msgBox.innerHTML = `
        <div class="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 font-mono space-y-3">
          <i data-lucide="cpu" class="w-12 h-12 text-emerald-500/40 animate-pulse"></i>
          <h4 class="font-orbitron text-slate-300 text-sm">NO PAIRED HARDWARE NODE</h4>
          <p class="text-xs max-w-sm">Select a contact or click "+ PAIR NEW ESP32 CELL".</p>
        </div>
      `;
    }
    return;
  }

  const chatAvatar = document.getElementById('chat-avatar');
  if (chatAvatar) chatAvatar.src = contact.avatar;
  document.getElementById('chat-name').innerText = contact.name;
  document.getElementById('chat-hardware-tag').innerHTML = `
    <i data-lucide="cpu" class="w-3.5 h-3.5 text-emerald-400"></i>
    ${contact.hardware.hardwareType} (${contact.hardware.deviceId})
  `;
  document.getElementById('chat-ip-tag').innerHTML = `
    <i data-lucide="wifi" class="w-3 h-3"></i>
    Wi-Fi Connected (${contact.hardware.ipAddress})
  `;

  const hudDev = document.getElementById('hud-device-id');
  if (hudDev) {
    hudDev.innerHTML = `
      <span class="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
      ${contact.hardware.deviceId}
    `;
  }

  const chatList = messages[contact.id] || [];
  if (!msgBox) return;

  if (chatList.length === 0) {
    msgBox.innerHTML = `
      <div class="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500 font-mono space-y-3">
        <i data-lucide="radio" class="w-12 h-12 text-emerald-500/40 animate-pulse"></i>
        <h4 class="font-orbitron text-slate-300 text-sm">NO MESSAGES IN LOG</h4>
        <p class="text-xs max-w-sm">Type an English message below to communicate with ${contact.name}'s ESP32 Braille cell!</p>
      </div>
    `;
    return;
  }

  msgBox.innerHTML = chatList.map(msg => {
    const isUser = msg.sender === 'user';
    return `
      <div class="flex flex-col ${isUser ? 'items-end' : 'items-start'} space-y-1.5">
        <div class="flex items-center gap-2 font-mono text-[10px] text-slate-400 px-1">
          ${isUser 
            ? `<span class="text-emerald-400 font-semibold">You (Non-Blind Operator)</span><span>&bull;</span><span>${msg.timestamp}</span>`
            : `<span class="text-amber-400 font-semibold flex items-center gap-1"><i data-lucide="zap" class="w-3 h-3 text-amber-400 animate-pulse"></i>${contact.name} (via ESP32 Cell)</span><span>&bull;</span><span>${msg.timestamp}</span>`
          }
        </div>

        <div class="max-w-xl sm:max-w-2xl rounded-2xl p-4 ${
          isUser
            ? 'liquid-bubble-operator text-slate-100 glow-green'
            : 'liquid-bubble-companion text-slate-100 glow-sun'
        }">
          ${msg.isIotHardwareEvent ? `
            <div class="mb-2 pb-1.5 border-b border-amber-500/30 flex items-center justify-between text-[10px] font-mono text-amber-300">
              <div class="flex items-center gap-1.5">
                <i data-lucide="cpu" class="w-3.5 h-3.5 text-amber-400"></i>
                <span>HARDWARE EVENT // ESP32 INPUT</span>
              </div>
              <span class="px-1.5 py-0.5 rounded bg-black/60 text-emerald-400 border border-emerald-500/30">
                ${msg.iotMeta?.rawGpioCode || 'GPIO_KEY_PRESS'}
              </span>
            </div>
          ` : ''}

          ${msg.imageSrc ? `
            <div class="mb-3 rounded-xl overflow-hidden border border-emerald-500/30">
              <img src="${msg.imageSrc}" class="w-full max-h-56 object-cover">
            </div>
          ` : ''}

          <div class="text-sm font-sans font-medium leading-relaxed">
            ${msg.englishText}
          </div>

          <div class="pt-2 mt-2 border-t border-slate-800 flex items-center justify-between">
            <button type="button" onclick="toggleMsgBraillePanel('${msg.id}', '${encodeURIComponent(msg.englishText)}')" class="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400 hover:text-emerald-200 transition-colors cursor-pointer py-0.5 px-1.5 rounded hover:bg-slate-800/60">
              <i data-lucide="chevron-down" id="braille-arrow-${msg.id}" class="w-3.5 h-3.5 transition-transform"></i>
              <span id="braille-toggle-text-${msg.id}">View Braille Translation</span>
            </button>

            <div class="flex items-center gap-2">
              <button onclick="speakText('${msg.englishText.replace(/'/g, "\\'")}')" title="Audio TTS Readout" class="text-xs text-slate-400 hover:text-emerald-300 flex items-center gap-1 transition-colors cursor-pointer">
                <i data-lucide="volume-2" class="w-3 h-3"></i>
                <span>Audio</span>
              </button>
              <span class="text-emerald-400 flex items-center gap-1 text-[10px] font-mono">
                <i data-lucide="check-check" class="w-3.5 h-3.5"></i>
                <span>Actuated</span>
              </span>
            </div>
          </div>

          <div id="braille-panel-${msg.id}" class="hidden mt-3 p-3 rounded-xl bg-black/60 border border-slate-700/60 space-y-3 font-mono">
            <div>
              <div class="text-[10px] text-slate-400 uppercase tracking-wider mb-1 flex items-center gap-1">
                <i data-lucide="sparkles" class="w-3 h-3 text-amber-400"></i>
                Transliterated Braille Unicode:
              </div>
              <div class="text-2xl font-bold tracking-widest text-amber-400 select-all overflow-x-auto py-0.5">
                ${msg.brailleUnicode || '⠀'}
              </div>
            </div>

            <div class="pt-2 border-t border-slate-800">
              <div class="text-[10px] text-slate-400 mb-2">Tactile Servos (Dots 1-6) on ESP32:</div>
              <div id="cells-container-${msg.id}" class="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1">
              </div>
            </div>
          </div>

        </div>
      </div>
    `;
  }).join('');

  msgBox.scrollTop = msgBox.scrollHeight;
  lucide.createIcons();
}

function toggleMsgBraillePanel(msgId, encodedText) {
  playPinClick(900);
  const text = decodeURIComponent(encodedText);
  const panel = document.getElementById(`braille-panel-${msgId}`);
  const arrow = document.getElementById(`braille-arrow-${msgId}`);
  const label = document.getElementById(`braille-toggle-text-${msgId}`);
  if (!panel) return;

  const isHidden = panel.classList.contains('hidden');
  if (isHidden) {
    panel.classList.remove('hidden');
    if (arrow) arrow.classList.add('rotate-180');
    if (label) label.innerText = 'Hide Braille';

    const container = document.getElementById(`cells-container-${msgId}`);
    if (container) {
      container.innerHTML = text.split('').map(char => {
        const map = BRAILLE_MAP[char.toLowerCase()] || { braille: '⠿', dots: [1,2,3,4,5,6] };
        return renderBrailleCellHTML(map.dots, char, map.braille);
      }).join('');
    }
  } else {
    panel.classList.add('hidden');
    if (arrow) arrow.classList.remove('rotate-180');
    if (label) label.innerText = 'View Braille Translation';
  }
}

// ----------------------------------------------------------------------------
// 8. SENDING & SIMULATING MESSAGES (ESP32 Integration)
// ----------------------------------------------------------------------------
function setMacro(phrase) {
  playPinClick(950);
  const input = document.getElementById('main-message-input');
  input.value = phrase;
  input.focus();
}

async function handleSendUserMessage(e) {
  e.preventDefault();
  const input = document.getElementById('main-message-input');
  const text = input.value.trim();
  if (!text || !activeContactId) return;

  playLaserSendChime();

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const brailleStr = englishToBraille(text);
  const contact = contacts.find(c => c.id === activeContactId);

  let newMessage = {
    id: `m-${Date.now()}`,
    sender: 'user',
    englishText: text,
    brailleUnicode: brailleStr,
    timestamp: timeStr,
    status: 'tactile_rendered',
    isIotHardwareEvent: false
  };

  if (contact && contact.conversation_id && window.location.protocol !== 'file:') {
    try {
      const res = await apiJson('/api/messages', {
        method: 'POST',
        body: JSON.stringify({
          conversation_id: contact.conversation_id,
          content: text,
          message_type: 'text'
        })
      });
      if (res && res.message) {
        newMessage.id = `db-${res.message.id}`;
        newMessage.dbId = res.message.id;
        newMessage.status = res.message.status || 'sent';
      }
    } catch (err) {
      console.warn('Backend message send fallback:', err.message);
    }
  }

  if (!messages[activeContactId]) messages[activeContactId] = [];
  if (!newMessage.dbId || !messages[activeContactId].some(m => m.dbId === newMessage.dbId)) {
    messages[activeContactId].push(newMessage);
  }

  // 1. Dispatch text to ESP32 Firmware /set?text=...
  if (window.ESP32) {
    window.ESP32.setText(text.toUpperCase());
  }

  // 2. Automatically speak aloud for the blind user
  speakText(text);

  telemetryLogs.unshift({
    id: `tel-${Date.now()}`,
    timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    event: 'ESP32_SERVO_DISPATCH',
    payload: `Transmitted "${text.slice(0, 16)}..." to 6 Servos. Braille: [${brailleStr.slice(0, 8)}].`,
    severity: 'info'
  });
  if (telemetryLogs.length > 20) telemetryLogs.pop();

  input.value = '';
  saveState();
  renderActiveChat();
  renderTelemetryLogs();
  lucide.createIcons();
}

function simulateIncomingPiMessage(customChar = '') {
  if (!activeContactId) return;
  playLaserSendChime();

  const targetContact = contacts.find(c => c.id === activeContactId);
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  let englishText = '';
  let brailleUnicode = '';

  if (customChar) {
    englishText = `[ESP32 Pushbutton Pressed: '${customChar.toUpperCase()}']`;
    brailleUnicode = englishToBraille(customChar);
  } else {
    const replies = [
      "I felt your message clearly! The 6 servo pins rose to 110 degrees.",
      "YES, message received through the tactile cell.",
      "Testing my ESP32 input buttons. Can you see this on the website?",
      "The servo response feels instantaneous and very distinct.",
      "HI! I am here and sensing you through the Braille cell."
    ];
    englishText = replies[Math.floor(Math.random() * replies.length)];
    brailleUnicode = englishToBraille(englishText);
  }

  const newMessage = {
    id: `m-${Date.now()}`,
    sender: 'blind_pi',
    englishText,
    brailleUnicode,
    timestamp: timeStr,
    status: 'read',
    isIotHardwareEvent: true,
    iotMeta: { rawGpioCode: 'ESP32_BUTTON_INPUT' }
  };

  if (!messages[activeContactId]) messages[activeContactId] = [];
  messages[activeContactId].push(newMessage);

  telemetryLogs.unshift({
    id: `tel-${Date.now()}`,
    timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    event: 'ESP32_BUTTON_PRESS',
    payload: `Hardware Button from ${targetContact?.name || 'Blind User'}: "${englishText.slice(0, 24)}..."`,
    severity: 'success'
  });
  if (telemetryLogs.length > 20) telemetryLogs.pop();

  saveState();
  renderActiveChat();
  renderTelemetryLogs();
  lucide.createIcons();
}

function deleteCurrentChat() {
  if (!activeContactId) return;
  playPinClick(600);
  const contact = contacts.find(c => c.id === activeContactId);
  if (confirm(`Delete all chats with ${contact?.name || 'this contact'}?`)) {
    messages[activeContactId] = [];
    saveState();
    renderActiveChat();
  }
}

function exportCurrentChat() {
  if (!activeContactId) return;
  playPinClick(1100);
  const contact = contacts.find(c => c.id === activeContactId);
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
    contact,
    exportedAt: new Date().toISOString(),
    messages: messages[activeContactId] || []
  }, null, 2));
  const a = document.createElement('a');
  a.setAttribute("href", dataStr);
  a.setAttribute("download", `brailleng_${(contact?.name || 'chat').replace(/\s+/g, '_')}.json`);
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function toggleHardwareHud() {
  playPinClick(900);
  const hud = document.getElementById('hardware-hud');
  if (hud) hud.classList.toggle('hidden');
}

// ----------------------------------------------------------------------------
// 9. 6-SERVO HARDWARE HUD SYNC (ESP32 Calibration)
// ----------------------------------------------------------------------------
function toggleVirtualServo(servoIndex) {
  playPinClick(700 + servoIndex * 60);
  if (window.ESP32) {
    window.toggleServo(servoIndex);
  }
}

function setupEsp32Subscription() {
  if (!window.ESP32) return;

  window.ESP32.subscribe((state) => {
    const activeChar = state.currentChar || ' ';
    const charEl = document.getElementById('hud-active-char');
    if (charEl) charEl.innerText = `CHAR: '${activeChar}'`;

    // Update 6 servos visual state
    for (let i = 0; i < 6; i++) {
      const isUp = state.dotStates[i] === 1;
      const btn = document.getElementById(`vservo-${i}`);
      if (btn) {
        if (isUp) {
          btn.className = 'w-9 h-9 rounded-full pin-active text-[10px] font-bold text-white scale-105 cursor-pointer flex flex-col items-center justify-center';
        } else {
          btn.className = 'w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex flex-col items-center justify-center text-[10px] font-bold text-slate-400 hover:border-emerald-400 cursor-pointer';
        }
      }
    }
  });

  window.ESP32.setBlindUserMessageListener((text, buttonInfo) => {
    simulateIncomingPiMessage(text);
  });
}

function renderTelemetryLogs() {
  const container = document.getElementById('telemetry-logs-container');
  if (!container) return;
  container.innerHTML = telemetryLogs.map(log => `
    <div class="p-1.5 rounded bg-slate-950 border border-slate-800/80 space-y-0.5">
      <div class="flex justify-between text-[9px]">
        <span class="text-emerald-400 font-bold">${log.event}</span>
        <span class="text-slate-600">${log.timestamp}</span>
      </div>
      <div class="text-slate-300 text-[10px] leading-tight">${log.payload}</div>
    </div>
  `).join('');
}

// ----------------------------------------------------------------------------
// 10. AI VISION IMAGE TRANSDUCER MODAL (Requirement 8)
// ----------------------------------------------------------------------------
let currentVisionImgSrc = "brailleng_reading_illustration.jpg";

function openVisionModal() {
  playPinClick(1100);
  const modal = document.getElementById('vision-modal');
  if (modal) modal.classList.remove('hidden');
}

function closeVisionModal() {
  playPinClick(600);
  const modal = document.getElementById('vision-modal');
  if (modal) modal.classList.add('hidden');
}

function selectVisionPreset(src) {
  currentVisionImgSrc = src;
  const preview = document.getElementById('vision-modal-preview');
  if (preview) preview.src = src;
  playPinClick(900);
}

function handleVisionFileUpload(e) {
  if (e.target.files && e.target.files[0]) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      selectVisionPreset(ev.target.result);
    };
    reader.readAsDataURL(e.target.files[0]);
  }
}

async function dispatchVisionAnalysis() {
  const laser = document.getElementById('vision-scan-laser');
  const btn = document.getElementById('btn-transmit-vision');
  if (laser) laser.classList.remove('hidden');
  if (btn) {
    btn.innerText = "Analyzing & Speaking to Blind...";
    btn.disabled = true;
  }

  playLaserSendChime();

  let visionResult = {
    title: "Woman Reading Braille Awakening a Landscape",
    spokenSummary: "This image shows a woman reading raised green Braille dots on a book with her fingertips. Above the book, a beautiful landscape awakens with rolling green hills, a lush round tree, a charming house with a red terracotta roof, white clouds, and a warm sun in the sky. It represents how eyes are a gift by God, and how touch allows the blind to experience the full visual splendor of the world.",
    brailleKeyword: "NATURE"
  };

  if (window.OculusVision) {
    visionResult = await window.OculusVision.processImageForBlind(currentVisionImgSrc, currentUser.name);
  } else {
    speakText(visionResult.spokenSummary);
    if (window.ESP32) window.ESP32.setText(visionResult.brailleKeyword);
  }

  if (laser) laser.classList.add('hidden');
  if (btn) {
    btn.innerText = "TRANSMIT & SPEAK TO BLIND";
    btn.disabled = false;
  }
  closeVisionModal();

  // Post to chat
  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const newMsg = {
    id: `m-${Date.now()}`,
    sender: 'user',
    englishText: `[Image Shared] ${visionResult.title} — "${visionResult.spokenSummary}"`,
    brailleUnicode: englishToBraille(visionResult.brailleKeyword),
    imageSrc: currentVisionImgSrc,
    timestamp: timeStr,
    status: 'tactile_rendered',
    isIotHardwareEvent: false
  };

  if (!messages[activeContactId]) messages[activeContactId] = [];
  messages[activeContactId].push(newMsg);
  saveState();
  renderActiveChat();
}

// ----------------------------------------------------------------------------
// 11. VOICE DICTATION (WEB SPEECH RECOGNITION)
// ----------------------------------------------------------------------------
let isDictating = false;
let speechRecognition = null;

function toggleVoiceDictation() {
  const SpeechClass = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechClass) {
    alert('Voice dictation is not supported by your current browser.');
    return;
  }

  const voiceBtn = document.getElementById('voice-btn');
  const voiceIcon = document.getElementById('voice-icon');

  if (isDictating) {
    if (speechRecognition) speechRecognition.stop();
    isDictating = false;
    voiceBtn.classList.remove('bg-rose-500', 'text-white', 'animate-pulse');
    voiceIcon.setAttribute('data-lucide', 'mic');
    lucide.createIcons();
    return;
  }

  try {
    speechRecognition = new SpeechClass();
    speechRecognition.lang = 'en-US';
    speechRecognition.continuous = false;

    speechRecognition.onstart = () => {
      isDictating = true;
      playPinClick(1200);
      voiceBtn.classList.add('bg-rose-500', 'text-white', 'animate-pulse');
      voiceIcon.setAttribute('data-lucide', 'mic-off');
      lucide.createIcons();
    };

    speechRecognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      const input = document.getElementById('main-message-input');
      input.value = input.value ? `${input.value} ${transcript}` : transcript;
      isDictating = false;
      voiceBtn.classList.remove('bg-rose-500', 'text-white', 'animate-pulse');
      voiceIcon.setAttribute('data-lucide', 'mic');
      lucide.createIcons();
    };

    speechRecognition.onerror = speechRecognition.onend = () => {
      isDictating = false;
      voiceBtn.classList.remove('bg-rose-500', 'text-white', 'animate-pulse');
      voiceIcon.setAttribute('data-lucide', 'mic');
      lucide.createIcons();
    };

    speechRecognition.start();
  } catch (err) {
    isDictating = false;
  }
}

// ----------------------------------------------------------------------------
// 12. NEW CONNECTION SETUP MODAL
// ----------------------------------------------------------------------------
function openNewConnectionModal() {
  playPinClick(1100);
  const modal = document.getElementById('new-connection-modal');
  if (modal) modal.classList.remove('hidden');
}

function closeNewConnectionModal() {
  playPinClick(600);
  const modal = document.getElementById('new-connection-modal');
  if (modal) modal.classList.add('hidden');
}

function handleCreateNewConnection(e) {
  e.preventDefault();
  const name = document.getElementById('new-contact-name').value.trim();
  const role = document.getElementById('new-contact-role').value.trim() || 'Braille Communicator';
  const board = document.getElementById('new-contact-board').value;
  const devId = document.getElementById('new-contact-device-id').value.trim();
  const ip = document.getElementById('new-contact-ip').value.trim();

  if (!name) return;
  playLaserSendChime();

  const newContact = {
    id: `contact-${Date.now()}`,
    name,
    role,
    avatar: 'https://images.unsplash.com/photo-1535713875002?auto=format&fit=crop&w=150&q=80',
    status: 'online',
    hardware: {
      deviceId: devId || 'ESP32-DEV-9921',
      hardwareType: board,
      ipAddress: ip || '192.168.1.200',
      signalStrength: 95,
      batteryPercent: 90
    }
  };

  contacts.unshift(newContact);
  activeContactId = newContact.id;

  messages[newContact.id] = [{
    id: `m-${Date.now()}`,
    sender: 'blind_pi',
    englishText: `Connected to ${newContact.hardware.hardwareType} (${newContact.hardware.deviceId}). 6 Servos calibrated to 20°/110°.`,
    brailleUnicode: englishToBraille(`Connected to ${newContact.hardware.deviceId}`),
    timestamp: 'Just now',
    status: 'read',
    isIotHardwareEvent: true,
    iotMeta: { rawGpioCode: 'ESP32_CALIBRATION_OK' }
  }];

  saveState();
  closeNewConnectionModal();
  renderDashboard();
}

// ----------------------------------------------------------------------------
// LIVING VECTOR ARTWORK INTERACTIONS & PARALLAX
// ----------------------------------------------------------------------------
let isArtworkFocus = false;

function toggleArtMode() {
  isArtworkFocus = !isArtworkFocus;
  document.body.classList.toggle('artwork-focus', isArtworkFocus);
  
  const label = document.getElementById('art-mode-label');
  const btn = document.getElementById('art-mode-toggle-btn');
  if (label) {
    label.innerText = isArtworkFocus ? 'Exit Art' : 'Living Art';
  }
  if (btn) {
    if (isArtworkFocus) {
      btn.classList.add('bg-amber-500/20', 'border-amber-400');
    } else {
      btn.classList.remove('bg-amber-500/20', 'border-amber-400');
    }
  }

  playPinClick(isArtworkFocus ? 1046 : 659);
}

function setupLivingArtworkInteractions() {
  // Dot hover & click sound triggers on the open Braille book in the vector art
  const dots = document.querySelectorAll('#vector-scene-container .b-dot');
  dots.forEach((dot, idx) => {
    dot.addEventListener('mouseenter', () => {
      playPinClick(600 + (idx % 12) * 45);
    });
    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      playPinClick(1200);
      dot.style.transform = 'scale(2.2)';
      dot.style.fill = '#F6AD55';
      setTimeout(() => {
        dot.style.transform = '';
        dot.style.fill = '';
      }, 400);
    });
  });

  // Cursor + scroll physics now live in scene_fx.js
}

// ----------------------------------------------------------------------------
// INITIALIZATION ON PAGE LOAD
// ----------------------------------------------------------------------------
window.addEventListener('DOMContentLoaded', () => {
  updateNavbarAuthUI();
  setupEsp32Subscription();
  handleLandingDemoInput('HELLO');
  setupLivingArtworkInteractions();
  initBackendSession();
  lucide.createIcons();
});
