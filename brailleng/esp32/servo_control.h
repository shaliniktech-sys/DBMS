#ifndef BRAILLENG_SERVO_CONTROL_H
#define BRAILLENG_SERVO_CONTROL_H

#include <ESP32Servo.h>
#include "config.h"

class ServoControl {
public:
  void begin() {
    ESP32PWM::allocateTimer(0);
    ESP32PWM::allocateTimer(1);
    ESP32PWM::allocateTimer(2);
    ESP32PWM::allocateTimer(3);

    for (int i = 0; i < NUM_SERVOS; i++) {
      _servos[i].setPeriodHertz(50);
      _servos[i].attach(servoPins[i], 500, 2400);
      _servos[i].write(SERVO_DOWN_ANGLE);
      _targetDots[i] = false;
      _appliedDots[i] = false;
    }
    _lastStepTime = 0;
    _nextServoIdx = 0;
    _stepping = false;
  }

  void setTargetPattern(const bool dots[6]) {
    for (int i = 0; i < NUM_SERVOS; i++) {
      _targetDots[i] = dots[i];
    }
    _nextServoIdx = 0;
    _stepping = true;
    _lastStepTime = 0;
  }

  void clearCell() {
    bool empty[6] = {false, false, false, false, false, false};
    setTargetPattern(empty);
  }

  // Non-blocking staggered servo actuation
  void update() {
    if (!_stepping) return;
    unsigned long now = millis();
    if (_lastStepTime != 0 && (now - _lastStepTime) < SERVO_STAGGER_MS) {
      return;
    }

    while (_nextServoIdx < NUM_SERVOS) {
      int idx = _nextServoIdx++;
      if (_appliedDots[idx] != _targetDots[idx]) {
        _appliedDots[idx] = _targetDots[idx];
        _servos[idx].write(_appliedDots[idx] ? SERVO_UP_ANGLE : SERVO_DOWN_ANGLE);
        _lastStepTime = now;
        return;
      }
    }

    _stepping = false;
  }

  bool isBusy() const {
    return _stepping;
  }

private:
  Servo _servos[NUM_SERVOS];
  bool _targetDots[NUM_SERVOS];
  bool _appliedDots[NUM_SERVOS];
  unsigned long _lastStepTime;
  int _nextServoIdx;
  bool _stepping;
};

#endif // BRAILLENG_SERVO_CONTROL_H
