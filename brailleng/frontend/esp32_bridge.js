/**
 * OCULUS DIVINA - ESP32 Hardware Bridge & Simulator
 * Mirrors the exact C++ firmware architecture:
 * 6 Servos (GPIO 13, 14, 27, 26, 25, 33) | 9 Buttons (GPIO 32, 22, 21, 12, 16, 15, 4, 5, 19)
 * Supports live HTTP Wi-Fi endpoints (/set, /next, /prev, /repeat, /clear, /state)
 * and seamless interactive virtual hardware simulation.
 */

const PIN_CONFIG = {
  servos: [
    { id: 0, dot: 1, gpio: 13, angleDown: 20, angleUp: 110, col: 0, row: 0 },
    { id: 1, dot: 2, gpio: 14, angleDown: 20, angleUp: 110, col: 0, row: 1 },
    { id: 2, dot: 3, gpio: 27, angleDown: 20, angleUp: 110, col: 0, row: 2 },
    { id: 3, dot: 4, gpio: 26, angleDown: 20, angleUp: 110, col: 1, row: 0 },
    { id: 4, dot: 5, gpio: 25, angleDown: 20, angleUp: 110, col: 1, row: 1 },
    { id: 5, dot: 6, gpio: 33, angleDown: 20, angleUp: 110, col: 1, row: 2 }
  ],
  buttons: [
    { index: 0, gpio: 32, label: 'NEXT', desc: 'Next Character' },
    { index: 1, gpio: 22, label: 'PREV', desc: 'Previous Character' },
    { index: 2, gpio: 21, label: 'REPEAT', desc: 'Repeat Current Character' },
    { index: 3, gpio: 12, label: 'BRAILLE', desc: 'Preset "BRAILLE"' },
    { index: 4, gpio: 16, label: 'CLEAR', desc: 'Clear Cell' },
    { index: 5, gpio: 15, label: 'HI', desc: 'Quick Reply "HI"' },
    { index: 6, gpio: 4,  label: 'HELP', desc: 'Quick Alert "HELP"' },
    { index: 7, gpio: 5,  label: 'YES', desc: 'Quick Reply "YES"' },
    { index: 8, gpio: 19, label: 'NO', desc: 'Quick Reply "NO"' }
  ]
};

// 6-bit Braille Lookup Table matching the exact ESP32 C++ function getBraillePattern
const ESP32_BRAILLE_MAP = {
  'A': 0b000001, // Dot 1
  'B': 0b000011, // Dots 1-2
  'C': 0b001001, // Dots 1-4
  'D': 0b011001, // Dots 1-4-5
  'E': 0b010001, // Dots 1-5
  'F': 0b001011, // Dots 1-2-4
  'G': 0b011011, // Dots 1-2-4-5
  'H': 0b010011, // Dots 1-2-5
  'I': 0b001010, // Dots 2-4
  'J': 0b011010, // Dots 2-4-5
  'K': 0b000101, // Dots 1-3
  'L': 0b000111, // Dots 1-2-3
  'M': 0b001101, // Dots 1-3-4
  'N': 0b011101, // Dots 1-3-4-5
  'O': 0b010101, // Dots 1-3-5
  'P': 0b001111, // Dots 1-2-3-4
  'Q': 0b011111, // Dots 1-2-3-4-5
  'R': 0b010111, // Dots 1-2-3-5
  'S': 0b001110, // Dots 2-3-4
  'T': 0b011110, // Dots 2-3-4-5
  'U': 0b100101, // Dots 1-3-6
  'V': 0b100111, // Dots 1-2-3-6
  'W': 0b111010, // Dots 2-4-5-6
  'X': 0b101101, // Dots 1-3-4-6
  'Y': 0b111101, // Dots 1-3-4-5-6
  'Z': 0b110101, // Dots 1-3-5-6

  '1': 0b000001,
  '2': 0b000011,
  '3': 0b001001,
  '4': 0b011001,
  '5': 0b010001,
  '6': 0b001011,
  '7': 0b011011,
  '8': 0b010011,
  '9': 0b001010,
  '0': 0b011010,
  ' ': 0b000000,
  '?': 0b100110,
  '!': 0b010110,
  '.': 0b110010
};

class ESP32Bridge {
  constructor() {
    this.deviceIP = localStorage.getItem('oculus_esp32_ip') || '';
    this.mode = this.deviceIP ? 'HARDWARE' : 'SIMULATOR'; // 'HARDWARE' or 'SIMULATOR'
    this.isConnected = false;
    this.pollInterval = null;

    // Internal firmware simulator state
    this.textQueue = "OCULUS";
    this.charIndex = 0;
    this.currentPattern = 0;
    this.lastButtonEvent = "None";
    this.servoAngles = [20, 20, 20, 20, 20, 20]; // 20 deg (down), 110 deg (up)

    this.subscribers = [];
    this.onBlindUserMessageCallback = null;

    // Initialize initial character display
    this.displayCurrentChar();
  }

  subscribe(callback) {
    this.subscribers.push(callback);
    this.notify();
  }

  notify() {
    const state = this.getState();
    this.subscribers.forEach(cb => {
      try { cb(state); } catch (e) { console.error(e); }
    });
  }

  getState() {
    const currentChar = this.textQueue.length > 0 && this.charIndex < this.textQueue.length 
      ? this.textQueue[this.charIndex] 
      : ' ';
    
    return {
      mode: this.mode,
      deviceIP: this.deviceIP,
      isConnected: this.isConnected,
      text: this.textQueue,
      index: this.charIndex,
      currentChar: currentChar,
      pattern: this.currentPattern,
      binaryPattern: (this.currentPattern.toString(2).padStart(6, '0')),
      lastButton: this.lastButtonEvent,
      servoAngles: [...this.servoAngles],
      dotStates: [0, 1, 2, 3, 4, 5].map(i => (this.currentPattern >> i) & 1)
    };
  }

  setDeviceIP(ip) {
    this.deviceIP = ip.trim().replace(/^http:\/\//, '').replace(/\/$/, '');
    localStorage.setItem('oculus_esp32_ip', this.deviceIP);
    if (this.deviceIP) {
      this.mode = 'HARDWARE';
      this.checkHardwareConnection();
      this.startPolling();
    } else {
      this.mode = 'SIMULATOR';
      this.stopPolling();
      this.isConnected = false;
      this.notify();
    }
  }

  useSimulatorMode() {
    this.mode = 'SIMULATOR';
    this.deviceIP = '';
    localStorage.removeItem('oculus_esp32_ip');
    this.stopPolling();
    this.isConnected = true;
    this.notify();
  }

  getBraillePattern(char) {
    const c = (char || ' ').toUpperCase();
    return ESP32_BRAILLE_MAP[c] !== undefined ? ESP32_BRAILLE_MAP[c] : 0b000000;
  }

  applyBraillePattern(pattern) {
    this.currentPattern = pattern;
    let upPins = 0;
    for (let dot = 0; dot < 6; dot++) {
      const isUp = (pattern >> dot) & 0x01;
      this.servoAngles[dot] = isUp ? 110 : 20;
      if (isUp) upPins++;
    }
    if (window.OculusAudio) {
      window.OculusAudio.playServoHum(upPins);
    }
    this.notify();
  }

  displayCurrentChar() {
    if (this.textQueue.length === 0) {
      this.applyBraillePattern(0);
      return;
    }
    if (this.charIndex < 0) this.charIndex = 0;
    if (this.charIndex >= this.textQueue.length) this.charIndex = this.textQueue.length - 1;

    const char = this.textQueue.charAt(this.charIndex);
    const pat = this.getBraillePattern(char);
    this.applyBraillePattern(pat);
    console.log(`[ESP32] Char [${this.charIndex + 1}/${this.textQueue.length}]: '${char}' -> Pattern 0b${pat.toString(2).padStart(6, '0')}`);
  }

  // API Callbacks matching ESP32 firmware endpoints
  async setText(text) {
    this.textQueue = String(text || '').trim().toUpperCase();
    this.charIndex = 0;
    this.displayCurrentChar();

    if (this.mode === 'HARDWARE' && this.deviceIP) {
      try {
        await fetch(`http://${this.deviceIP}/set?text=${encodeURIComponent(text)}`, { mode: 'no-cors' });
      } catch (err) {
        console.warn('Hardware dispatch failed, falling back to simulator logic', err);
      }
    }
  }

  async nextChar() {
    if (this.textQueue.length === 0) return;
    this.charIndex = (this.charIndex + 1) % this.textQueue.length;
    this.displayCurrentChar();

    if (this.mode === 'HARDWARE' && this.deviceIP) {
      try {
        await fetch(`http://${this.deviceIP}/next`, { mode: 'no-cors' });
      } catch (e) {}
    }
  }

  async prevChar() {
    if (this.textQueue.length === 0) return;
    this.charIndex = (this.charIndex - 1 + this.textQueue.length) % this.textQueue.length;
    this.displayCurrentChar();

    if (this.mode === 'HARDWARE' && this.deviceIP) {
      try {
        await fetch(`http://${this.deviceIP}/prev`, { mode: 'no-cors' });
      } catch (e) {}
    }
  }

  async repeatChar() {
    this.displayCurrentChar();
    if (this.mode === 'HARDWARE' && this.deviceIP) {
      try {
        await fetch(`http://${this.deviceIP}/repeat`, { mode: 'no-cors' });
      } catch (e) {}
    }
  }

  async clearCell() {
    this.textQueue = "";
    this.charIndex = 0;
    this.applyBraillePattern(0);

    if (this.mode === 'HARDWARE' && this.deviceIP) {
      try {
        await fetch(`http://${this.deviceIP}/clear`, { mode: 'no-cors' });
      } catch (e) {}
    }
  }

  /**
   * Hardware push button trigger (mimics onButtonPressed(idx) on ESP32)
   */
  handleButtonPress(idx) {
    const btn = PIN_CONFIG.buttons[idx];
    if (!btn) return;

    this.lastButtonEvent = `Btn ${idx + 1} (GPIO ${btn.gpio}) - ${btn.label}`;
    console.log(`[ESP32] Hardware event: ${this.lastButtonEvent}`);

    if (window.OculusAudio) {
      window.OculusAudio.playPopClick(520 + idx * 40);
    }

    switch (idx) {
      case 0: // Next
        this.nextChar();
        break;
      case 1: // Prev
        this.prevChar();
        break;
      case 2: // Repeat
        this.repeatChar();
        break;
      case 3: // BRAILLE preset
        this.textQueue = "BRAILLE";
        this.charIndex = 0;
        this.displayCurrentChar();
        this.dispatchBlindUserMessage("BRAILLE");
        break;
      case 4: // Clear
        this.clearCell();
        break;
      case 5: // HI preset
        this.textQueue = "HI";
        this.charIndex = 0;
        this.displayCurrentChar();
        this.dispatchBlindUserMessage("HI! I am here and sensing you.");
        break;
      case 6: // HELP preset
        this.textQueue = "HELP";
        this.charIndex = 0;
        this.displayCurrentChar();
        this.dispatchBlindUserMessage("HELP needed at my station!");
        break;
      case 7: // YES preset
        this.textQueue = "YES";
        this.charIndex = 0;
        this.displayCurrentChar();
        this.dispatchBlindUserMessage("YES, understood.");
        break;
      case 8: // NO preset
        this.textQueue = "NO";
        this.charIndex = 0;
        this.displayCurrentChar();
        this.dispatchBlindUserMessage("NO, please check again.");
        break;
    }

    this.notify();
  }

  dispatchBlindUserMessage(text) {
    if (this.onBlindUserMessageCallback) {
      this.onBlindUserMessageCallback(text, this.lastButtonEvent);
    }
  }

  setBlindUserMessageListener(cb) {
    this.onBlindUserMessageCallback = cb;
  }

  async checkHardwareConnection() {
    if (!this.deviceIP) {
      this.isConnected = false;
      return;
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);
      const res = await fetch(`http://${this.deviceIP}/state`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        this.isConnected = true;
        this.textQueue = data.text || '';
        this.charIndex = data.index || 0;
        this.currentPattern = data.pattern || 0;
        this.lastButtonEvent = data.lastButton || 'None';
        this.notify();
      }
    } catch (err) {
      // If hardware is not reachable, gracefully mark as disconnected and continue via simulation
      this.isConnected = false;
      this.notify();
    }
  }

  startPolling() {
    this.stopPolling();
    this.pollInterval = setInterval(() => {
      if (this.mode === 'HARDWARE' && this.deviceIP) {
        this.checkHardwareConnection();
      }
    }, 1500);
  }

  stopPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }
}

window.ESP32 = new ESP32Bridge();
