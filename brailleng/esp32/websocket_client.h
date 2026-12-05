#ifndef BRAILLENG_WEBSOCKET_CLIENT_H
#define BRAILLENG_WEBSOCKET_CLIENT_H

#include <WebSocketsClient.h>
#include <ArduinoJson.h>
#include "config.h"

struct BrailleCellItem {
  char label[6];
  bool dots[6];
};

typedef void (*OnBrailleMessageCallback)(int messageId, const BrailleCellItem *cells, int count);

class DeviceWebSocketClient {
public:
  void begin(OnBrailleMessageCallback cb) {
    _onMessage = cb;
    String path = String("/ws/device?device_id=") + DEVICE_ID + "&token=" + DEVICE_TOKEN;

    _ws.onEvent([this](WStype_t type, uint8_t *payload, size_t length) {
      this->handleEvent(type, payload, length);
    });

    if (USE_TLS) {
      _ws.beginSSL(SERVER_HOST, SERVER_PORT, path.c_str());
    } else {
      _ws.begin(SERVER_HOST, SERVER_PORT, path.c_str());
    }
    _ws.setReconnectInterval(3000);
    _ws.enableHeartbeat(15000, 3000, 2);
  }

  void loop() {
    _ws.loop();
  }

  bool isConnected() const {
    return _connected;
  }

  void sendAckReceived(int messageId) {
    if (!_connected) return;
    StaticJsonDocument<128> doc;
    doc["type"] = "ack_received";
    doc["message_id"] = messageId;
    sendJson(doc);
  }

  void sendDisplayProgress(int messageId, int currentIndex, int totalChars, const char *currentChar, const char *status) {
    if (!_connected) return;
    StaticJsonDocument<256> doc;
    doc["type"] = "display_progress";
    doc["message_id"] = messageId;
    doc["current_index"] = currentIndex;
    doc["total_chars"] = totalChars;
    doc["current_char"] = currentChar;
    doc["status"] = status;
    sendJson(doc);
  }

  void sendBrailleMessage(const String &text) {
    if (!_connected || text.length() == 0) return;
    StaticJsonDocument<640> doc;
    doc["type"] = "braille_message";
    doc["text"] = text;
    sendJson(doc);
  }

  void sendInputMode(const char *mode, const char *voiceStatus) {
    if (!_connected) return;
    StaticJsonDocument<192> doc;
    doc["type"] = "input_mode";
    doc["mode"] = mode;
    doc["voice_status"] = voiceStatus;
    sendJson(doc);
  }

private:
  WebSocketsClient _ws;
  bool _connected = false;
  OnBrailleMessageCallback _onMessage = nullptr;

  template <typename TDoc>
  void sendJson(const TDoc &doc) {
    String out;
    serializeJson(doc, out);
    _ws.sendTXT(out);
  }

  void handleEvent(WStype_t type, uint8_t *payload, size_t length) {
    switch (type) {
      case WStype_CONNECTED:
        _connected = true;
        Serial.println("[WS] Connected to BRAILLENG backend.");
        break;

      case WStype_DISCONNECTED:
        _connected = false;
        Serial.println("[WS] Disconnected from backend.");
        break;

      case WStype_TEXT: {
        DynamicJsonDocument doc(8192);
        DeserializationError err = deserializeJson(doc, payload, length);
        if (err) {
          Serial.println("[WS] JSON parse error");
          return;
        }
        const char *msgType = doc["type"] | "";
        if (strcmp(msgType, "braille_message") == 0 && _onMessage) {
          int messageId = doc["message_id"] | 0;
          JsonArray arr = doc["cells"].as<JsonArray>();
          int count = min((int)arr.size(), 256);
          static BrailleCellItem cellBuf[256];
          for (int i = 0; i < count; i++) {
            const char *lbl = arr[i]["c"] | "?";
            strncpy(cellBuf[i].label, lbl, 5);
            cellBuf[i].label[5] = '\0';
            JsonArray dots = arr[i]["d"].as<JsonArray>();
            for (int d = 0; d < 6; d++) {
              cellBuf[i].dots[d] = (dots[d] | 0) != 0;
            }
          }
          _onMessage(messageId, cellBuf, count);
        }
        break;
      }

      default:
        break;
    }
  }
};

#endif // BRAILLENG_WEBSOCKET_CLIENT_H
