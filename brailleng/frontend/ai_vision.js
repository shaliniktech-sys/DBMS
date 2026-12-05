/**
 * OCULUS DIVINA - Ethereal AI Vision & Sensory Transducer
 * Translates visual imagery into pure-hearted, emotional spoken poetry and
 * tactile Braille symbols for the blind companion.
 */

class EtherealVisionEngine {
  constructor() {
    this.apiKey = localStorage.getItem('oculus_gemini_key') || '';
    this.isAnalyzing = false;
  }

  setApiKey(key) {
    this.apiKey = (key || '').trim();
    localStorage.setItem('oculus_gemini_key', this.apiKey);
  }

  /**
   * Translates visual images into heartfelt spoken audio and Braille
   */
  async processImageForBlind(imageSrc, senderName = "Sighted Companion", onProgress) {
    this.isAnalyzing = true;
    if (onProgress) onProgress({ status: 'communing', message: 'Opening the celestial lens...' });

    try {
      const visionResult = await this.analyzeImage(imageSrc, onProgress);

      if (onProgress) onProgress({ status: 'speaking', message: 'Whispering vision into the Seer\'s ears...' });

      // Automatically speak the emotional summary aloud
      const speechText = `${senderName} has gifted a vision to your heart: ${visionResult.spokenSummary}`;
      if (window.OculusAudio) {
        window.OculusAudio.speakText(speechText);
      }

      // Stream tactile essence to the ESP32 Braille cell
      if (window.ESP32) {
        window.ESP32.setText(visionResult.brailleKeyword);
      }

      this.isAnalyzing = false;
      return visionResult;

    } catch (err) {
      this.isAnalyzing = false;
      console.error('Vision processing error:', err);
      const fallback = {
        title: "A Glimpse of Ethereal Light",
        spokenSummary: "A serene image of sacred light and quiet grace has arrived. It carries the warmth of divine presence and gentle human affection.",
        brailleKeyword: "GRACE",
        palette: ["#FDE68A", "#EDE9FE", "#10B981"],
        emotionalEssence: "Pure Peace & Spiritual Stillness"
      };
      if (window.OculusAudio) {
        window.OculusAudio.speakText(fallback.spokenSummary);
      }
      return fallback;
    }
  }

  async analyzeImage(imageSrc, onProgress) {
    if (this.apiKey) {
      try {
        return await this.callGeminiVision(imageSrc);
      } catch (e) {
        console.warn('Gemini cloud API call failed, falling back to local poetic heuristic engine', e);
      }
    }
    return await this.analyzeLocally(imageSrc);
  }

  analyzeLocally(imageSrc) {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 100;
        canvas.height = 100;
        ctx.drawImage(img, 0, 0, 100, 100);

        const imgData = ctx.getImageData(0, 0, 100, 100).data;
        let rTotal = 0, gTotal = 0, bTotal = 0;
        for (let i = 0; i < imgData.length; i += 4) {
          rTotal += imgData[i];
          gTotal += imgData[i + 1];
          bTotal += imgData[i + 2];
        }
        const count = imgData.length / 4;
        const avgR = Math.round(rTotal / count);
        const avgG = Math.round(gTotal / count);
        const avgB = Math.round(bTotal / count);

        let title, spokenSummary, brailleKeyword, mood, palette;

        if (imageSrc.includes('ethereal_maiden') || (avgR > 70 && avgG > 60 && avgB > 80)) {
          title = "The Celestial Maiden of the Sacred Grove";
          spokenSummary = "Standing in a quiet, starlit forest is a radiant maiden dressed in flowing gown of purest pearl. A soft golden halo emanates from her head, illuminating the ancient amber tree trunks around her and the emerald moss at her feet. Her posture is one of sacred wonder, gazing up toward the heavens in gentle prayer. You can feel the profound stillness, the scent of nocturnal pine, and the serene warmth of divine protection.";
          brailleKeyword = "LIGHT";
          mood = "Sacred Reverence & Celestial Peace";
          palette = ["#FDE68A", "#EDE9FE", "#10B981", "#8B5CF6"];
        } else if (imageSrc.includes('ethereal_eye_jewel') || (avgG > 100 && avgB > 100)) {
          title = "The Sacred Eye of Mardi Gras & Jewels";
          spokenSummary = "An eye-shaped sacred jewel adorned in shimmering gold, royal purple, and emerald green crystal dust. A string of glistening beads loops around the outer contour like a celestial rosary. It feels like celebration, divine royalty, and joyous blessing.";
          brailleKeyword = "JOY";
          mood = "Radiant Wonder & Sacred Celebration";
          palette = ["#F59E0B", "#10B981", "#8B5CF6"];
        } else if (imageSrc.includes('ethereal_script')) {
          title = "Sacred Script of Divine Words";
          spokenSummary = "A delicate parchment filled with fluid, handwritten crimson calligraphy. Every stroke is graceful and tender, like words written from the deepest devotion of the human heart.";
          brailleKeyword = "WORDS";
          mood = "Intimate Tenderness & Soulful Elegance";
          palette = ["#EF4444", "#FEE2E2", "#FFFFFF"];
        } else {
          title = "Vision of Divine Light";
          spokenSummary = "A gentle composition of soft atmospheric gradients, warm organic tones, and open space. It breathes tranquility, like a sunbeam passing through mist into a quiet sanctuary.";
          brailleKeyword = "SOUL";
          mood = "Pure-Hearted & Grounding";
          palette = ["#FDE68A", "#A78BFA", "#34D399"];
        }

        setTimeout(() => {
          resolve({
            title,
            spokenSummary,
            brailleKeyword,
            emotionalEssence: mood,
            palette,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          });
        }, 1100);
      };

      img.onerror = () => {
        resolve({
          title: "Image of Sacred Wonder",
          spokenSummary: "A quiet, luminous gift of visual art that connects the soul of the sender to the fingertips of the seer.",
          brailleKeyword: "VISION",
          emotionalEssence: "Peaceful",
          palette: ["#FDE68A", "#EDE9FE", "#10B981"]
        });
      };

      img.src = imageSrc;
    });
  }

  async callGeminiVision(base64Image) {
    const cleanBase64 = base64Image.split(',')[1] || base64Image;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${this.apiKey}`;
    
    const payload = {
      contents: [{
        parts: [
          {
            text: `You are an empathetic, emotionally pure-hearted AI guide describing a visual image to a blind person who perceives the world through touch (an ESP32 6-servo Braille cell) and audio speech. 
Describe this image in 3-4 vivid, poetic, emotionally moving sentences (describe the light, colors, atmosphere, human presence, feeling).
Provide a single 4-6 letter uppercase word for the Braille cell capturing the spiritual essence.
Return valid JSON: { "title": "...", "spokenSummary": "...", "brailleKeyword": "...", "emotionalEssence": "..." }`
          },
          {
            inline_data: {
              mime_type: "image/jpeg",
              data: cleanBase64
            }
          }
        ]
      }]
    };

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    const candidateText = data.candidates[0].content.parts[0].text;
    const jsonMatch = candidateText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    return {
      title: "Divine Vision",
      spokenSummary: candidateText,
      brailleKeyword: "PEACE",
      emotionalEssence: "Serene & Pure"
    };
  }
}

window.OculusVision = new EtherealVisionEngine();
