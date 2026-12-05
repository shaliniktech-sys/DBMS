#ifndef BRAILLENG_CONFIG_H
#define BRAILLENG_CONFIG_H

#include <Arduino.h>

// ==================== WIFI & BACKEND CONFIG ====================
// Tested Wi-Fi credentials from working ESP32 sketch
#define WIFI_SSID       "iPhone"
#define WIFI_PASSWORD   "rujul0607"

#define SERVER_HOST     "192.168.1.100"
#define SERVER_PORT     8000
#define USE_TLS         false

// Must match DEMO_DEVICE_ID and DEMO_DEVICE_TOKEN in backend .env
#define DEVICE_ID       "esp32-braille-01"
#define DEVICE_TOKEN    "change-this-esp32-device-token"

// ==================== PUSHBUTTON CONFIGURATION (EXACT) ====================
// Note: GPIO 12 (MTDI) and GPIO 15 (MTDO) are boot strapping pins.
// Buttons are wired active-LOW to GND; do not hold GPIO 12 button during power-on/reset.
const int NUM_BUTTONS = 9;
const int buttonPins[NUM_BUTTONS] = {
    32, 22, 21, 12, 16, 15, 4, 5, 19
};

// Logical indices into buttonPins[]
#define BTN_IDX_DOT1    0   // GPIO 32
#define BTN_IDX_DOT2    1   // GPIO 22
#define BTN_IDX_DOT3    2   // GPIO 21
#define BTN_IDX_DOT4    3   // GPIO 12
#define BTN_IDX_DOT5    4   // GPIO 16
#define BTN_IDX_DOT6    5   // GPIO 15
#define BTN_IDX_SPACE   6   // GPIO 4
#define BTN_IDX_NEXT    7   // GPIO 5
#define BTN_IDX_SEND    8   // GPIO 19 (Short press = Send Braille, Long press = Voice Mode)

const unsigned long DEBOUNCE_MS         = 40;
const unsigned long LONG_PRESS_MS       = 800;

// ==================== SERVO CONFIGURATION (EXACT) ====================
const int NUM_SERVOS = 6;
const int servoPins[NUM_SERVOS] = {
    13, 14, 27, 26, 25, 33
};

// Calibrated servo angles from tested ESP32 sketch
const int SERVO_DOWN_ANGLE      = 20;
const int SERVO_UP_ANGLE        = 110;
const unsigned long SERVO_STAGGER_MS = 35;   // Stagger activation to limit peak current
const unsigned long CELL_CLEAR_MS    = 180;  // Brief lower between consecutive characters

// Optional auto-advance reading delay in ms (0 = wait indefinitely for physical NEXT button)
const unsigned long AUTO_ADVANCE_MS  = 0;

// ==================== INMP441 MICROPHONE (EXACT) ====================
// Mic INMP441 uses: SCK=18, WS=23, SD=34
#define I2S_SCK 18
#define I2S_WS  23
#define I2S_SD  34

#define AUDIO_SAMPLE_RATE       16000
#define AUDIO_MAX_SECONDS       4
#define AUDIO_UPLOAD_RETRIES    3

#endif // BRAILLENG_CONFIG_H
