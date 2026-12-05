#ifndef BRAILLENG_AUDIO_UPLOAD_H
#define BRAILLENG_AUDIO_UPLOAD_H

#include <WiFi.h>
#include <HTTPClient.h>
#include "config.h"

class AudioUploader {
public:
  static bool uploadWav(const int16_t *samples, size_t sampleCount) {
    if (!samples || sampleCount == 0 || WiFi.status() != WL_CONNECTED) {
      return false;
    }

    uint32_t dataSize = (uint32_t)(sampleCount * sizeof(int16_t));
    uint32_t wavSize = 44 + dataSize;
    uint8_t wavHeader[44];
    buildWavHeader(wavHeader, dataSize, AUDIO_SAMPLE_RATE, 1, 16);

    const String boundary = "----BRAILLENGAudioBoundary7e1";
    String head = "--" + boundary + "\r\n"
                  "Content-Disposition: form-data; name=\"file\"; filename=\"esp32_voice.wav\"\r\n"
                  "Content-Type: audio/wav\r\n\r\n";
    String tail = "\r\n--" + boundary + "--\r\n";

    size_t totalLen = head.length() + wavSize + tail.length();
    uint8_t *payload = (uint8_t *)malloc(totalLen);
    if (!payload) {
      Serial.println("[UPLOAD] Not enough RAM to build multipart body.");
      return false;
    }

    size_t offset = 0;
    memcpy(payload + offset, head.c_str(), head.length()); offset += head.length();
    memcpy(payload + offset, wavHeader, 44); offset += 44;
    memcpy(payload + offset, samples, dataSize); offset += dataSize;
    memcpy(payload + offset, tail.c_str(), tail.length()); offset += tail.length();

    String url = String(USE_TLS ? "https://" : "http://") + SERVER_HOST + ":" + String(SERVER_PORT) + "/api/audio/transcribe";

    bool success = false;
    for (int attempt = 1; attempt <= AUDIO_UPLOAD_RETRIES; attempt++) {
      HTTPClient http;
      http.begin(url);
      http.setTimeout(30000);
      http.addHeader("Content-Type", "multipart/form-data; boundary=" + boundary);
      http.addHeader("X-Device-Id", DEVICE_ID);
      http.addHeader("X-Device-Token", DEVICE_TOKEN);

      int code = http.POST(payload, totalLen);
      String resp = http.getString();
      http.end();

      Serial.printf("[UPLOAD] Attempt %d -> HTTP %d: %s\n", attempt, code, resp.c_str());
      if (code >= 200 && code < 300) {
        success = true;
        break;
      }
      if (code >= 400 && code < 500) {
        // Client/auth error, do not retry
        break;
      }
      delay(500);
    }

    free(payload);
    return success;
  }

private:
  static void buildWavHeader(uint8_t *h, uint32_t dataSize, uint32_t sampleRate, uint16_t channels, uint16_t bits) {
    uint32_t fileSize = 36 + dataSize;
    uint32_t byteRate = sampleRate * channels * (bits / 8);
    uint16_t blockAlign = channels * (bits / 8);

    memcpy(h + 0, "RIFF", 4);
    memcpy(h + 4, &fileSize, 4);
    memcpy(h + 8, "WAVE", 4);
    memcpy(h + 12, "fmt ", 4);
    uint32_t fmtSize = 16;
    uint16_t audioFmt = 1;
    memcpy(h + 16, &fmtSize, 4);
    memcpy(h + 20, &audioFmt, 2);
    memcpy(h + 22, &channels, 2);
    memcpy(h + 24, &sampleRate, 4);
    memcpy(h + 28, &byteRate, 4);
    memcpy(h + 32, &blockAlign, 2);
    memcpy(h + 34, &bits, 2);
    memcpy(h + 36, "data", 4);
    memcpy(h + 40, &dataSize, 4);
  }
};

#endif // BRAILLENG_AUDIO_UPLOAD_H
