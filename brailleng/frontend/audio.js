/**
 * OCULUS DIVINA - Ethereal Acoustic Engine
 * Pure-hearted, serene sound synthesis:
 * - Crystal Singing Bowl harmonic frequencies (528Hz Love/Miracle solfeggio & 432Hz golden harmony)
 * - Gentle velvet servo stepping tones (soft organic marimba hum)
 * - Calming raindrop tactile clicks
 * - Emotionally expressive Web Speech API voice synthesis & voice recognition
 */

class EtherealAudioEngine {
  constructor() {
    this.ctx = null;
    this.speechSynth = window.speechSynthesis || null;
    this.recognition = null;
    this.isListening = false;
    this.soundEnabled = true;
    this.selectedVoice = null;

    this.initAudioContext();
    this.initSpeechSynth();
    this.initSpeechRecognition();
  }

  initAudioContext() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      this.ctx = new AudioContext();
    }
  }

  ensureContext() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  initSpeechSynth() {
    if (!this.speechSynth) return;
    const loadVoices = () => {
      const voices = this.speechSynth.getVoices();
      // Select the gentlest, warmest, most natural voice
      this.selectedVoice = voices.find(v => 
        (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Serena') || v.name.includes('Moira') || v.name.includes('Karen')) && v.lang.includes('en')
      ) || voices[0];
    };
    loadVoices();
    if (this.speechSynth.onvoiceschanged !== undefined) {
      this.speechSynth.onvoiceschanged = loadVoices;
    }
  }

  initSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      this.recognition = new SpeechRecognition();
      this.recognition.continuous = false;
      this.recognition.interimResults = false;
      this.recognition.lang = 'en-US';
    }
  }

  /**
   * Gentle, organic tactile servo feedback (warm sine harmonic pulse)
   */
  playServoHum(pinCount = 1) {
    if (!this.soundEnabled || !this.ctx) return;
    this.ensureContext();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const baseFreq = 216; // Harmonic A3 (432Hz subharmonic)
    osc.frequency.setValueAtTime(baseFreq + pinCount * 12, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq + pinCount * 24, now + 0.08);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  /**
   * Soft crystal waterdrop tap for messaging interaction
   */
  playSoftTap(pitch = 528) {
    if (!this.soundEnabled || !this.ctx) return;
    this.ensureContext();

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.5, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.8, now + 0.12);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  /**
   * Celestial Singing Bowl / Harp Chime (528Hz Solfeggio Love & Healing Frequency)
   */
  playCelestialChime() {
    if (!this.soundEnabled || !this.ctx) return;
    this.ensureContext();

    const now = this.ctx.currentTime;
    const freqs = [432, 528, 648, 864]; // Pure natural harmonics

    freqs.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.05);
      gain.gain.linearRampToValueAtTime(0.06 / (idx + 1), now + idx * 0.05 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.00001, now + 1.8);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now + idx * 0.05);
      osc.stop(now + 1.9);
    });
  }

  /**
   * Warm, emotional voice narration for the blind companion
   */
  speakText(text, onStart, onEnd) {
    if (!this.speechSynth || !text) return;
    this.speechSynth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    if (this.selectedVoice) {
      utterance.voice = this.selectedVoice;
    }
    utterance.rate = 0.95; // Slightly calmer, gentle pace
    utterance.pitch = 1.0;
    utterance.volume = 0.95;

    if (onStart) utterance.onstart = onStart;
    if (onEnd) utterance.onend = onEnd;

    this.speechSynth.speak(utterance);
  }

  stopSpeech() {
    if (this.speechSynth) {
      this.speechSynth.cancel();
    }
  }

  /**
   * Voice input for blind user (Transcribes speech to text)
   */
  startVoiceInput(onResult, onError, onEnd) {
    if (!this.recognition) {
      if (onError) onError('Speech Recognition is unavailable in this environment.');
      return;
    }

    try {
      this.recognition.onstart = () => {
        this.isListening = true;
        this.playSoftTap(660);
      };
      this.recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        if (onResult) onResult(transcript);
      };
      this.recognition.onerror = (err) => {
        this.isListening = false;
        if (onError) onError(err.error);
      };
      this.recognition.onend = () => {
        this.isListening = false;
        if (onEnd) onEnd();
      };
      this.recognition.start();
    } catch (e) {
      console.warn('Voice recognition already listening', e);
    }
  }

  stopVoiceInput() {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
      this.isListening = false;
    }
  }
}

window.OculusAudio = new EtherealAudioEngine();
