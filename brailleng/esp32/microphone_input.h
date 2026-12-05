#ifndef BRAILLENG_MICROPHONE_INPUT_H
#define BRAILLENG_MICROPHONE_INPUT_H

#include <driver/i2s.h>
#include "config.h"

class MicrophoneInput {
public:
  MicrophoneInput() : _buffer(nullptr), _maxSamples(0), _sampleCount(0), _recording(false), _initialized(false) {}

  bool begin() {
    _maxSamples = AUDIO_SAMPLE_RATE * AUDIO_MAX_SECONDS;
    size_t bytesNeeded = _maxSamples * sizeof(int16_t);
    _buffer = (int16_t *)malloc(bytesNeeded);
    if (!_buffer) {
      Serial.println("[MIC] Failed to allocate audio buffer!");
      return false;
    }

    i2s_config_t i2s_config = {
      .mode = (i2s_mode_t)(I2S_MODE_MASTER | I2S_MODE_RX),
      .sample_rate = AUDIO_SAMPLE_RATE,
      .bits_per_sample = I2S_BITS_PER_SAMPLE_32BIT,
      .channel_format = I2S_CHANNEL_FMT_ONLY_LEFT,
      .communication_format = I2S_COMM_FORMAT_STAND_I2S,
      .intr_alloc_flags = ESP_INTR_FLAG_LEVEL1,
      .dma_buf_count = 8,
      .dma_buf_len = 256,
      .use_apll = false,
      .tx_desc_auto_clear = false,
      .fixed_mclk = 0
    };

    i2s_pin_config_t pin_config = {
      .bck_io_num = I2S_SCK,
      .ws_io_num = I2S_WS,
      .data_out_num = I2S_PIN_NO_CHANGE,
      .data_in_num = I2S_SD
    };

    if (i2s_driver_install(I2S_NUM_0, &i2s_config, 0, NULL) != ESP_OK) {
      Serial.println("[MIC] i2s_driver_install failed");
      return false;
    }
    if (i2s_set_pin(I2S_NUM_0, &pin_config) != ESP_OK) {
      Serial.println("[MIC] i2s_set_pin failed");
      return false;
    }

    i2s_zero_dma_buffer(I2S_NUM_0);
    _initialized = true;
    return true;
  }

  bool startRecording() {
    if (!_initialized || !_buffer) return false;
    _sampleCount = 0;
    i2s_zero_dma_buffer(I2S_NUM_0);
    _recording = true;
    Serial.println("[MIC] Recording started...");
    return true;
  }

  void stopRecording() {
    _recording = false;
    Serial.printf("[MIC] Recording stopped. Captured %u samples.\n", (unsigned int)_sampleCount);
  }

  // Non-blocking chunk read; returns true if recording hit max capacity
  bool update() {
    if (!_recording || !_initialized) return false;

    int32_t rawChunk[128];
    size_t bytesRead = 0;
    esp_err_t err = i2s_read(I2S_NUM_0, rawChunk, sizeof(rawChunk), &bytesRead, 5 / portTICK_PERIOD_MS);
    if (err == ESP_OK && bytesRead > 0) {
      size_t samplesRead = bytesRead / sizeof(int32_t);
      for (size_t i = 0; i < samplesRead; i++) {
        if (_sampleCount >= _maxSamples) {
          stopRecording();
          return true;
        }
        // INMP441 outputs 24-bit signed audio MSB-aligned in 32-bit slot
        int16_t s16 = (int16_t)(rawChunk[i] >> 16);
        _buffer[_sampleCount++] = s16;
      }
    }
    return false;
  }

  bool isRecording() const { return _recording; }
  const int16_t *getBuffer() const { return _buffer; }
  size_t getSampleCount() const { return _sampleCount; }

private:
  int16_t *_buffer;
  size_t _maxSamples;
  size_t _sampleCount;
  bool _recording;
  bool _initialized;
};

#endif // BRAILLENG_MICROPHONE_INPUT_H
