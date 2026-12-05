#include <WiFi.h>
#include <WebServer.h>
#include "config.h"
#include "button_input.h"
#include "servo_control.h"
#include "microphone_input.h"
#include "braille_decoder.h"
#include "websocket_client.h"
#include "audio_upload.h"

// ==================== INPUT MODE STATE MACHINE ====================
enum InputMode {
  MODE_BRAILLE = 0,
  MODE_VOICE_RECORDING = 1
};

InputMode currentMode = MODE_BRAILLE;

// ==================== HARDWARE MODULES ====================
ButtonInput buttons;
ServoControl servos;
MicrophoneInput mic;
BrailleDecoder decoder;
DeviceWebSocketClient wsClient;
WebServer httpServer(80);
String httpTextQueue = "HELLO";
int httpCharIndex = 0;
uint8_t httpCurrentPattern = 0;
String lastHttpButtonEvent = "None";

// ==================== OUTGOING BRAILLE BUFFER ====================
bool activeDots[6] = {false, false, false, false, false, false};
String outgoingTextBuffer = "";

// ==================== INCOMING DISPLAY QUEUE ====================
const int MAX_DISPLAY_CELLS = 256;
BrailleCellItem displayQueue[MAX_DISPLAY_CELLS];
int displayMessageId = 0;
int displayTotalCells = 0;
int displayCurrentIdx = -1;
bool displayActive = false;
bool clearingBetweenChars = false;
unsigned long clearStartMs = 0;
unsigned long cellRaisedMs = 0;

void connectWiFi() {
  Serial.printf("[WIFI] Connecting to %s", WIFI_SSID);
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) {
    delay(400);
    Serial.print(".");
  }
  Serial.printf("\n[WIFI] Connected. IP: %s\n", WiFi.localIP().toString().c_str());
}

void showCurrentCell() {
  if (!displayActive || displayCurrentIdx < 0 || displayCurrentIdx >= displayTotalCells) return;
  servos.setTargetPattern(displayQueue[displayCurrentIdx].dots);
  cellRaisedMs = millis();
  wsClient.sendDisplayProgress(
    displayMessageId,
    displayCurrentIdx,
    displayTotalCells,
    displayQueue[displayCurrentIdx].label,
    "displaying"
  );
  Serial.printf("[DISPLAY] Cell %d/%d (%s)\n",
                displayCurrentIdx + 1,
                displayTotalCells,
                displayQueue[displayCurrentIdx].label);
}

void advanceDisplayCell() {
  if (!displayActive) return;

  if (displayCurrentIdx + 1 >= displayTotalCells) {
    // Finished displaying entire message
    servos.clearCell();
    wsClient.sendDisplayProgress(
      displayMessageId,
      displayTotalCells - 1,
      displayTotalCells,
      displayQueue[displayTotalCells - 1].label,
      "displayed"
    );
    displayActive = false;
    displayCurrentIdx = -1;
    Serial.println("[DISPLAY] Message completed.");
    return;
  }

  // Lower cell briefly before raising next character
  servos.clearCell();
  clearingBetweenChars = true;
  clearStartMs = millis();
}

void onIncomingBrailleMessage(int messageId, const BrailleCellItem *cells, int count) {
  if (count <= 0) return;
  wsClient.sendAckReceived(messageId);

  displayMessageId = messageId;
  displayTotalCells = min(count, MAX_DISPLAY_CELLS);
  for (int i = 0; i < displayTotalCells; i++) {
    displayQueue[i] = cells[i];
  }
  displayCurrentIdx = 0;
  displayActive = true;
  clearingBetweenChars = false;
  showCurrentCell();
}

void clearActiveDots() {
  for (int i = 0; i < 6; i++) activeDots[i] = false;
}

void finishVoiceRecordingAndUpload() {
  mic.stopRecording();
  wsClient.sendInputMode("VOICE_MODE", "UPLOADING");
  bool ok = AudioUploader::uploadWav(mic.getBuffer(), mic.getSampleCount());
  currentMode = MODE_BRAILLE;
  wsClient.sendInputMode("BRAILLE_MODE", ok ? "IDLE" : "ERROR");
}

uint8_t getHttpBraillePattern(char c) {
  c = toupper(c);
  switch (c) {
    case 'A': return 0b000001;
    case 'B': return 0b000011;
    case 'C': return 0b001001;
    case 'D': return 0b011001;
    case 'E': return 0b010001;
    case 'F': return 0b001011;
    case 'G': return 0b011011;
    case 'H': return 0b010011;
    case 'I': return 0b001010;
    case 'J': return 0b011010;
    case 'K': return 0b000101;
    case 'L': return 0b000111;
    case 'M': return 0b001101;
    case 'N': return 0b011101;
    case 'O': return 0b010101;
    case 'P': return 0b001111;
    case 'Q': return 0b011111;
    case 'R': return 0b010111;
    case 'S': return 0b001110;
    case 'T': return 0b011110;
    case 'U': return 0b100101;
    case 'V': return 0b100111;
    case 'W': return 0b111010;
    case 'X': return 0b101101;
    case 'Y': return 0b111101;
    case 'Z': return 0b110101;
    case '1': return 0b000001;
    case '2': return 0b000011;
    case '3': return 0b001001;
    case '4': return 0b011001;
    case '5': return 0b010001;
    case '6': return 0b001011;
    case '7': return 0b011011;
    case '8': return 0b010011;
    case '9': return 0b001010;
    case '0': return 0b011010;
    case ' ':
    default:  return 0b000000;
  }
}

void applyHttpPattern(uint8_t pat) {
  httpCurrentPattern = pat;
  bool dots[6];
  for (int i = 0; i < 6; i++) {
    dots[i] = ((pat >> i) & 0x01) != 0;
  }
  servos.setTargetPattern(dots);
}

void displayHttpCurrentChar() {
  if (httpTextQueue.length() == 0) {
    applyHttpPattern(0);
    return;
  }
  if (httpCharIndex < 0) httpCharIndex = 0;
  if (httpCharIndex >= (int)httpTextQueue.length()) httpCharIndex = httpTextQueue.length() - 1;
  applyHttpPattern(getHttpBraillePattern(httpTextQueue.charAt(httpCharIndex)));
}

void setupHttpServer() {
  httpServer.enableCORS(true);
  httpServer.on("/set", []() {
    if (httpServer.hasArg("text")) {
      httpTextQueue = httpServer.arg("text");
      httpCharIndex = 0;
      displayHttpCurrentChar();
    }
    httpServer.send(200, "text/plain", "OK");
  });
  httpServer.on("/next", []() {
    if (httpTextQueue.length() > 0) {
      httpCharIndex = (httpCharIndex + 1) % httpTextQueue.length();
      displayHttpCurrentChar();
    }
    httpServer.send(200, "text/plain", "OK");
  });
  httpServer.on("/prev", []() {
    if (httpTextQueue.length() > 0) {
      httpCharIndex = (httpCharIndex - 1 + httpTextQueue.length()) % httpTextQueue.length();
      displayHttpCurrentChar();
    }
    httpServer.send(200, "text/plain", "OK");
  });
  httpServer.on("/repeat", []() {
    displayHttpCurrentChar();
    httpServer.send(200, "text/plain", "OK");
  });
  httpServer.on("/clear", []() {
    httpTextQueue = "";
    httpCharIndex = 0;
    applyHttpPattern(0);
    httpServer.send(200, "text/plain", "OK");
  });
  httpServer.on("/state", []() {
    String escaped = httpTextQueue;
    escaped.replace("\"", "\\\"");
    String json = "{\"text\":\"" + escaped + "\",\"index\":" + String(httpCharIndex) +
                  ",\"pattern\":" + String(httpCurrentPattern) +
                  ",\"lastButton\":\"" + lastHttpButtonEvent + "\"}";
    httpServer.send(200, "application/json", json);
  });
  httpServer.begin();
  Serial.printf("[HTTP] Direct ESP32 bridge listening on http://%s\n", WiFi.localIP().toString().c_str());
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\n=== BRAILLENG ESP32 FIRMWARE ===");

  buttons.begin();
  servos.begin();
  mic.begin();

  connectWiFi();
  setupHttpServer();
  wsClient.begin(onIncomingBrailleMessage);
}

void loop() {
  httpServer.handleClient();
  wsClient.loop();
  servos.update();

  // Handle inter-character clearing delay (non-blocking)
  if (displayActive && clearingBetweenChars) {
    if (millis() - clearStartMs >= CELL_CLEAR_MS) {
      clearingBetweenChars = false;
      displayCurrentIdx++;
      showCurrentCell();
    }
  } else if (displayActive && AUTO_ADVANCE_MS > 0) {
    if (millis() - cellRaisedMs >= AUTO_ADVANCE_MS) {
      advanceDisplayCell();
    }
  }

  // Handle active I2S voice recording
  if (currentMode == MODE_VOICE_RECORDING) {
    bool bufferFull = mic.update();
    if (bufferFull) {
      finishVoiceRecordingAndUpload();
    }
  }

  // Process physical pushbuttons
  ButtonEvents ev = buttons.update();

  if (currentMode == MODE_VOICE_RECORDING) {
    // Any press of SEND stops recording and uploads audio
    if (ev.sendShortPressed || ev.sendLongPressed) {
      finishVoiceRecordingAndUpload();
    }
    return;
  }

  // ===== MODE_BRAILLE =====
  // 1. Toggle Braille dot latches (Dots 1-6)
  for (int d = 0; d < 6; d++) {
    if (ev.dotPressed[d]) {
      activeDots[d] = !activeDots[d];
      Serial.printf("[BTN] Dot %d -> %s\n", d + 1, activeDots[d] ? "ON" : "OFF");
    }
  }

  // 2. NEXT button: either advances incoming display cell OR confirms outgoing Braille character
  if (ev.nextPressed) {
    bool anyDotLatched = false;
    for (int d = 0; d < 6; d++) {
      if (activeDots[d]) anyDotLatched = true;
    }

    if (displayActive && !anyDotLatched) {
      advanceDisplayCell();
    } else if (anyDotLatched) {
      bool isIndicator = false;
      bool isValid = false;
      char ch = decoder.decodePattern(activeDots, isIndicator, isValid);
      if (isValid && !isIndicator && ch != '\0') {
        outgoingTextBuffer += ch;
        Serial.printf("[BRAILLE] Decoded '%c' -> Buffer: \"%s\"\n", ch, outgoingTextBuffer.c_str());
      } else if (!isValid) {
        Serial.println("[BRAILLE] Invalid 6-dot pattern ignored.");
      }
      clearActiveDots();
    }
  }

  // 3. SPACE button
  if (ev.spacePressed) {
    outgoingTextBuffer += ' ';
    decoder.resetState();
    clearActiveDots();
    Serial.printf("[BRAILLE] Space -> Buffer: \"%s\"\n", outgoingTextBuffer.c_str());
  }

  // 4. SEND short press -> Submit outgoing Braille message
  if (ev.sendShortPressed) {
    outgoingTextBuffer.trim();
    if (outgoingTextBuffer.length() > 0) {
      wsClient.sendBrailleMessage(outgoingTextBuffer);
      Serial.printf("[BRAILLE] Sent message: \"%s\"\n", outgoingTextBuffer.c_str());
      outgoingTextBuffer = "";
      decoder.resetState();
      clearActiveDots();
    }
  }

  // 5. SEND long press -> Switch to Voice Mode & start INMP441 recording
  if (ev.sendLongPressed) {
    if (mic.startRecording()) {
      currentMode = MODE_VOICE_RECORDING;
      wsClient.sendInputMode("VOICE_MODE", "RECORDING");
    }
  }
}
