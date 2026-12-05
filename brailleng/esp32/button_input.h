#ifndef BRAILLENG_BUTTON_INPUT_H
#define BRAILLENG_BUTTON_INPUT_H

#include "config.h"

struct ButtonEvents {
  bool dotPressed[6];
  bool spacePressed;
  bool nextPressed;
  bool sendShortPressed;
  bool sendLongPressed;
};

class ButtonInput {
public:
  void begin() {
    unsigned long now = millis();
    for (int i = 0; i < NUM_BUTTONS; i++) {
      int pin = buttonPins[i];
      if (pin == 34 || pin == 35 || pin == 36 || pin == 39) {
        pinMode(pin, INPUT);
      } else {
        pinMode(pin, INPUT_PULLUP);
      }
      _lastReading[i] = digitalRead(pin);
      _stableState[i] = _lastReading[i];
      _lastDebounceTime[i] = now;
    }
    _sendPressStart = 0;
    _sendLongFired = false;
  }

  ButtonEvents update() {
    ButtonEvents ev = {};
    unsigned long now = millis();

    for (int i = 0; i < NUM_BUTTONS; i++) {
      int reading = digitalRead(buttonPins[i]);
      if (reading != _lastReading[i]) {
        _lastDebounceTime[i] = now;
      }
      _lastReading[i] = reading;

      if ((now - _lastDebounceTime[i]) >= DEBOUNCE_MS) {
        if (reading != _stableState[i]) {
          _stableState[i] = reading;

          if (_stableState[i] == LOW) {
            // Pressed edge (active-LOW)
            if (i >= 0 && i < 6) {
              ev.dotPressed[i] = true;
            } else if (i == BTN_IDX_SPACE) {
              ev.spacePressed = true;
            } else if (i == BTN_IDX_NEXT) {
              ev.nextPressed = true;
            } else if (i == BTN_IDX_SEND) {
              _sendPressStart = now;
              _sendLongFired = false;
            }
          } else {
            // Released edge
            if (i == BTN_IDX_SEND && !_sendLongFired && _sendPressStart > 0) {
              ev.sendShortPressed = true;
              _sendPressStart = 0;
            }
          }
        }
      }
    }

    // Long press detection while SEND button is held LOW
    if (_stableState[BTN_IDX_SEND] == LOW && !_sendLongFired && _sendPressStart > 0) {
      if ((now - _sendPressStart) >= LONG_PRESS_MS) {
        _sendLongFired = true;
        ev.sendLongPressed = true;
      }
    }

    return ev;
  }

private:
  int _lastReading[NUM_BUTTONS];
  int _stableState[NUM_BUTTONS];
  unsigned long _lastDebounceTime[NUM_BUTTONS];
  unsigned long _sendPressStart = 0;
  bool _sendLongFired = false;
};

#endif // BRAILLENG_BUTTON_INPUT_H
