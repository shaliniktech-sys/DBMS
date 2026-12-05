"""Grade 1 English <-> Six-Dot Braille conversion.

Six-dot ordering across frontend, backend, and ESP32 firmware:
Index 0: Dot 1 (top-left)
Index 1: Dot 2 (middle-left)
Index 2: Dot 3 (bottom-left)
Index 3: Dot 4 (top-right)
Index 4: Dot 5 (middle-right)
Index 5: Dot 6 (bottom-right)
"""

from typing import List, Dict, Tuple, Optional

LETTERS: Dict[str, List[bool]] = {
    "a": [True, False, False, False, False, False],
    "b": [True, True, False, False, False, False],
    "c": [True, False, False, True, False, False],
    "d": [True, False, False, True, True, False],
    "e": [True, False, False, False, True, False],
    "f": [True, True, False, True, False, False],
    "g": [True, True, False, True, True, False],
    "h": [True, True, False, False, True, False],
    "i": [False, True, False, True, False, False],
    "j": [False, True, False, True, True, False],
    "k": [True, False, True, False, False, False],
    "l": [True, True, True, False, False, False],
    "m": [True, False, True, True, False, False],
    "n": [True, False, True, True, True, False],
    "o": [True, False, True, False, True, False],
    "p": [True, True, True, True, False, False],
    "q": [True, True, True, True, True, False],
    "r": [True, True, True, False, True, False],
    "s": [False, True, True, True, False, False],
    "t": [False, True, True, True, True, False],
    "u": [True, False, True, False, False, True],
    "v": [True, True, True, False, False, True],
    "w": [False, True, False, True, True, True],
    "x": [True, False, True, True, False, True],
    "y": [True, False, True, True, True, True],
    "z": [True, False, True, False, True, True],
}

DIGITS: Dict[str, List[bool]] = {
    "1": LETTERS["a"],
    "2": LETTERS["b"],
    "3": LETTERS["c"],
    "4": LETTERS["d"],
    "5": LETTERS["e"],
    "6": LETTERS["f"],
    "7": LETTERS["g"],
    "8": LETTERS["h"],
    "9": LETTERS["i"],
    "0": LETTERS["j"],
}

PUNCTUATION: Dict[str, List[bool]] = {
    " ": [False, False, False, False, False, False],
    ",": [False, True, False, False, False, False],
    ";": [False, True, True, False, False, False],
    ":": [False, True, False, False, True, False],
    ".": [False, True, False, False, True, True],
    "!": [False, True, True, False, True, False],
    "?": [False, True, True, False, False, True],
    "-": [False, False, True, False, False, True],
    "'": [False, False, True, False, False, False],
    "/": [False, False, True, True, False, False],
}

CAP_INDICATOR: List[bool] = [False, False, False, False, False, True]
NUM_INDICATOR: List[bool] = [False, False, True, True, True, True]

_PATTERN_TO_LETTER: Dict[Tuple[bool, ...], str] = {tuple(v): k for k, v in LETTERS.items()}
_PATTERN_TO_DIGIT: Dict[Tuple[bool, ...], str] = {tuple(v): k for k, v in DIGITS.items()}
_PATTERN_TO_PUNCT: Dict[Tuple[bool, ...], str] = {tuple(v): k for k, v in PUNCTUATION.items()}


def text_to_braille_cells(text: str) -> List[Dict]:
    """Convert English text to an ordered list of 6-dot Braille cells."""
    cells: List[Dict] = []
    in_number_mode = False

    for ch in text:
        if "0" <= ch <= "9":
            if not in_number_mode:
                cells.append({"char": "#", "dots": list(NUM_INDICATOR)})
                in_number_mode = True
            cells.append({"char": ch, "dots": list(DIGITS[ch])})
        elif "A" <= ch <= "Z":
            in_number_mode = False
            cells.append({"char": "CAP", "dots": list(CAP_INDICATOR)})
            cells.append({"char": ch, "dots": list(LETTERS[ch.lower()])})
        elif "a" <= ch <= "z":
            in_number_mode = False
            cells.append({"char": ch, "dots": list(LETTERS[ch])})
        elif ch in PUNCTUATION:
            in_number_mode = False
            label = "SPC" if ch == " " else ch
            cells.append({"char": label, "dots": list(PUNCTUATION[ch])})
        # Unsupported characters are skipped safely

    return cells


def decode_braille_cells(cells: List[List[bool]]) -> Tuple[str, List[int]]:
    """Decode a sequence of 6-boolean cells into English text.

    Returns (decoded_text, invalid_cell_indices).
    """
    out: List[str] = []
    invalid_indices: List[int] = []
    cap_next = False
    num_mode = False

    for idx, cell in enumerate(cells):
        if len(cell) != 6:
            invalid_indices.append(idx)
            continue
        key = tuple(bool(d) for d in cell)

        if key == tuple(CAP_INDICATOR):
            cap_next = True
            num_mode = False
            continue
        if key == tuple(NUM_INDICATOR):
            num_mode = True
            cap_next = False
            continue

        if num_mode and key in _PATTERN_TO_DIGIT:
            out.append(_PATTERN_TO_DIGIT[key])
            continue

        if key in _PATTERN_TO_LETTER:
            num_mode = False
            ch = _PATTERN_TO_LETTER[key]
            out.append(ch.upper() if cap_next else ch)
            cap_next = False
            continue

        if key in _PATTERN_TO_PUNCT:
            num_mode = False
            cap_next = False
            out.append(_PATTERN_TO_PUNCT[key])
            continue

        invalid_indices.append(idx)

    return "".join(out), invalid_indices


def cells_to_compact_payload(cells: List[Dict]) -> List[Dict]:
    """Convert cells to compact integer 0/1 arrays for ESP32 JSON payload."""
    return [
        {
            "c": cell["char"],
            "d": [1 if dot else 0 for dot in cell["dots"]],
        }
        for cell in cells
    ]
