# BRAILLENG — Two-Way Braille & Voice IoT Communication Platform

BRAILLENG connects sighted users and a blind user in real time using a FastAPI backend, an accessible web interface, and a physical ESP32 Braille cell with 6 servo actuators, 9 pushbuttons, and an INMP441 I2S microphone.

---

## Project Structure

```text
BRAILLENG/
  frontend/
    index.html
    style.css
    script.js
    auth.js
    chat.js
    device.js
    braille.js
  backend/
    main.py
    database.py
    authentication.py
    messaging.py
    braille.py
    device_manager.py
    websocket_manager.py
    audio_handler.py
    speech_to_text.py
    demo_user.py
  esp32/
    main.ino
    config.h
    button_input.h
    servo_control.h
    microphone_input.h
    braille_decoder.h
    websocket_client.h
    audio_upload.h
  tests/
    test_brailleng.py
  requirements.txt
  .env.example
  README.md
```

---

## 1. Backend & Website Setup (Windows / PowerShell)

1. **Create and activate virtual environment** (already created if `.venv` exists):
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. **Configure environment variables**:
   ```powershell
   Copy-Item .env.example .env
   ```
   Edit `.env` and set:
   - `SECRET_KEY`: a long random string
   - `DEMO_BLIND_EMAIL` & `DEMO_BLIND_PASSWORD`: credentials for the seeded demo blind user
   - `DEMO_DEVICE_ID` & `DEMO_DEVICE_TOKEN`: credentials for your physical ESP32
   - `STT_PROVIDER` (`openai`, `groq`, or `deepgram`) and `STT_API_KEY`: real speech-to-text credentials

3. **Run the server**:
   ```powershell
   .\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 0.0.0.0 --port 8000
   ```
   Open `http://localhost:8000` in your browser (or `http://<YOUR_PC_LAN_IP>:8000` from other devices).

4. **Run automated backend tests**:
   ```powershell
   .\.venv\Scripts\python.exe -m pytest -v
   ```

---

## 2. ESP32 Hardware Pinout (Exact)

### Pushbuttons (9x, active-LOW to GND)
| Button | GPIO | Function |
|---|---|---|
| 1 | 32 | Braille Dot 1 |
| 2 | 22 | Braille Dot 2 |
| 3 | 21 | Braille Dot 3 |
| 4 | 12 | Braille Dot 4 *(Boot strapping pin — do not hold pressed during reset/power-on)* |
| 5 | 16 | Braille Dot 5 |
| 6 | 15 | Braille Dot 6 *(Boot strapping pin)* |
| 7 | 4 | Space |
| 8 | 5 | Next Character (Advance incoming display OR confirm outgoing Braille cell) |
| 9 | 19 | Send (Short press = Send Braille, Long press >= 800ms = Start/Stop Voice Recording) |

### Servo Motors (6x, Single Braille Cell)
| Servo | GPIO | Braille Dot |
|---|---|---|
| 1 | 13 | Dot 1 |
| 2 | 14 | Dot 2 |
| 3 | 27 | Dot 3 |
| 4 | 26 | Dot 4 |
| 5 | 25 | Dot 5 |
| 6 | 33 | Dot 6 |

### INMP441 I2S Microphone
| INMP441 | ESP32 GPIO |
|---|---|
| VDD | 3V3 |
| GND | GND |
| L/R | GND |
| SCK | GPIO 18 |
| WS | GPIO 23 |
| SD | GPIO 34 |

---

## 3. Arduino IDE Upload Instructions

1. Install **Arduino IDE 2.x** and add the **ESP32 by Espressif Systems** board package via **Boards Manager**.
2. Install the following libraries via **Library Manager**:
   - `ESP32Servo` (by Kevin Harrington / John K. Bennett)
   - `WebSockets` (by Markus Sattler / Links2004)
   - `ArduinoJson` (by Benoit Blanchon, v6 or v7)
3. Open `esp32/main.ino` in Arduino IDE (all `.h` files in `esp32/` load automatically as tabs).
4. Edit `esp32/config.h`:
   - Set `WIFI_SSID` and `WIFI_PASSWORD`
   - Set `SERVER_HOST` to your PC's local IPv4 address (e.g. `192.168.1.100`, run `ipconfig` in PowerShell to check)
   - Set `DEVICE_ID` and `DEVICE_TOKEN` to match `DEMO_DEVICE_ID` and `DEMO_DEVICE_TOKEN` in `.env`
5. Select your ESP32 board (e.g. **ESP32 Dev Module**) and COM port, then click **Upload**.
6. Open **Serial Monitor** at `115200` baud to verify `[WIFI] Connected` and `[WS] Connected to BRAILLENG backend.`

---

## 4. Troubleshooting

- **ESP32 fails to boot or flash when buttons are wired**: Ensure Button 4 (GPIO 12) is not held LOW/HIGH during reset; keep buttons normally open (`INPUT_PULLUP`).
- **Servos jitter or ESP32 browns out**: Power the 6 servos from an external 5V supply with a shared GND to the ESP32, rather than the ESP32's 3.3V/VIN pin.
- **Voice transcription returns HTTP 503**: Verify `STT_PROVIDER` and `STT_API_KEY` are set in `.env`. Failed uploads are safely retained as `.wav` files in `backend/uploads/`.
- **ESP32 cannot reach backend**: Ensure Windows Firewall allows inbound TCP on port `8000` and that `uvicorn` is bound to `--host 0.0.0.0`.
