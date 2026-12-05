#ifndef BRAILLENG_BRAILLE_DECODER_H
#define BRAILLENG_BRAILLE_DECODER_H

#include <Arduino.h>

/**
 * Grade 1 Six-Dot Braille Decoder
 * Dot bitmask: bit 0 = Dot 1 ... bit 5 = Dot 6
 * Matches backend/braille.py and frontend/braille.js.
 */
class BrailleDecoder {
public:
  BrailleDecoder() : _capNext(false), _numMode(false) {}

  void resetState() {
    _capNext = false;
    _numMode = false;
  }

  static uint8_t dotsToMask(const bool dots[6]) {
    uint8_t mask = 0;
    for (int i = 0; i < 6; i++) {
      if (dots[i]) {
        mask |= (1 << i);
      }
    }
    return mask;
  }

  // Returns decoded ASCII char, or '\0' if indicator/invalid (sets isIndicator if valid indicator)
  char decodePattern(const bool dots[6], bool &isIndicator, bool &isValid) {
    uint8_t mask = dotsToMask(dots);
    isIndicator = false;
    isValid = true;

    // Capitalization indicator: Dot 6 (0b100000 = 32)
    if (mask == 0b100000) {
      _capNext = true;
      _numMode = false;
      isIndicator = true;
      return '\0';
    }

    // Number indicator: Dots 3,4,5,6 (0b111100 = 60)
    if (mask == 0b111100) {
      _numMode = true;
      _capNext = false;
      isIndicator = true;
      return '\0';
    }

    // Space (all dots 0)
    if (mask == 0b000000) {
      _numMode = false;
      _capNext = false;
      return ' ';
    }

    // Letters a-z (Grade 1)
    char letter = maskToLetter(mask);
    if (letter != '\0') {
      if (_numMode && letter >= 'a' && letter <= 'j') {
        if (letter == 'j') return '0';
        return (char)('1' + (letter - 'a'));
      }
      _numMode = false;
      if (_capNext) {
        _capNext = false;
        return (char)(letter - 32); // Uppercase
      }
      return letter;
    }

    // Punctuation
    _numMode = false;
    _capNext = false;
    switch (mask) {
      case 0b000010: return ',';  // Dot 2
      case 0b000110: return ';';  // Dots 2,3
      case 0b010010: return ':';  // Dots 2,5
      case 0b110010: return '.';  // Dots 2,5,6
      case 0b010110: return '!';  // Dots 2,3,5
      case 0b100110: return '?';  // Dots 2,3,6
      case 0b100100: return '-';  // Dots 3,6
      case 0b000100: return '\''; // Dot 3
      case 0b001100: return '/';  // Dots 3,4
      default:
        isValid = false;
        return '\0';
    }
  }

private:
  bool _capNext;
  bool _numMode;

  static char maskToLetter(uint8_t mask) {
    switch (mask) {
      case 0b000001: return 'a';
      case 0b000011: return 'b';
      case 0b001001: return 'c';
      case 0b011001: return 'd';
      case 0b010001: return 'e';
      case 0b001011: return 'f';
      case 0b011011: return 'g';
      case 0b010011: return 'h';
      case 0b001010: return 'i';
      case 0b011010: return 'j';
      case 0b000101: return 'k';
      case 0b000111: return 'l';
      case 0b001101: return 'm';
      case 0b011101: return 'n';
      case 0b010101: return 'o';
      case 0b001111: return 'p';
      case 0b011111: return 'q';
      case 0b010111: return 'r';
      case 0b001110: return 's';
      case 0b011110: return 't';
      case 0b100101: return 'u';
      case 0b100111: return 'v';
      case 0b111010: return 'w';
      case 0b101101: return 'x';
      case 0b111101: return 'y';
      case 0b110101: return 'z';
      default: return '\0';
    }
  }
};

#endif // BRAILLENG_BRAILLE_DECODER_H
