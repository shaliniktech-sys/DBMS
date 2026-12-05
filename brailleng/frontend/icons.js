/**
 * OCULUS DIVINA - Ethereal Eye Vector Iconography
 * Pure-hearted, emotional, and professional vector eye designs:
 * - Divine Eye: Delicate sacred eye with glowing iris and celestial starlight
 * - Profile Eye: Serene spiritual eye with pure soul silhouette
 * - Send Eye: Elegant glance with luminous light pulse
 * - Mic Eye: Eye surrounded by tranquil acoustic ripples
 * - Vision / Camera Eye: Celestial lens with crystalline aperture
 * - Braille Hardware Eye: Eye sheltering 6 sacred tactile dots in golden ratio
 * - Double Tick Eye: WhatsApp-inspired read receipt with ethereal eyes
 * - Teardrop Clear: A pure crystalline pearl of clarity
 * - Prev / Next: Gentle glances left and right
 */

const ETHEREAL_ICONS = {
  divineEye: (size = 24, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <defs>
        <radialGradient id="divineGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#FDE68A" stop-opacity="0.9"/>
          <stop offset="50%" stop-color="#A78BFA" stop-opacity="0.6"/>
          <stop offset="100%" stop-color="#34D399" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <!-- Subtle halo -->
      <circle cx="50" cy="50" r="42" stroke="url(#divineGlow)" stroke-width="1.5" stroke-dasharray="3 4" opacity="0.6"/>
      <!-- Soft eyelid curves -->
      <path d="M12 50 C26 28 74 28 88 50 C74 72 26 72 12 50 Z" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <!-- Iris -->
      <circle cx="50" cy="50" r="15" stroke="${color}" stroke-width="2" fill="url(#divineGlow)"/>
      <circle cx="50" cy="50" r="6" fill="${color}"/>
      <circle cx="47" cy="47" r="2" fill="#FFF"/>
    </svg>
  `,

  chatEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <!-- Chat bubble shaped with eye contour -->
      <path d="M15 48 C26 30 74 30 85 48 C74 66 26 66 15 48 Z" stroke="${color}" stroke-width="2.5" fill="none"/>
      <path d="M30 65 L22 75 L38 65" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
      <circle cx="50" cy="48" r="11" stroke="${color}" stroke-width="2"/>
      <circle cx="50" cy="48" r="4.5" fill="${color}"/>
    </svg>
  `,

  profileEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M14 50 C28 32 72 32 86 50 C72 68 28 68 14 50 Z" stroke="${color}" stroke-width="2.2" fill="none"/>
      <!-- Soul silhouette nestled in pupil -->
      <circle cx="50" cy="44" r="5" fill="${color}"/>
      <path d="M41 58 C41 52 45 49 50 49 C55 49 59 52 59 58" stroke="${color}" stroke-width="2" fill="none"/>
    </svg>
  `,

  sendEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M14 50 C26 34 74 34 86 50 C74 66 26 66 14 50 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <circle cx="48" cy="50" r="13" stroke="${color}" stroke-width="1.8"/>
      <!-- Fluid celestial light arrow -->
      <path d="M42 50 L56 50 M50 44 L56 50 L50 56" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,

  micEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <!-- Serene eye emitting sound aura -->
      <path d="M16 50 C28 36 72 36 84 50 C72 64 28 64 16 50 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <rect x="46" y="42" width="8" height="13" rx="4" stroke="${color}" stroke-width="2" fill="none"/>
      <path d="M42 49 C42 55 46 58 50 58 C54 58 58 55 58 49" stroke="${color}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
      <!-- Acoustic ripple -->
      <path d="M88 40 C93 45 93 55 88 60" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>
    </svg>
  `,

  visionEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <!-- Crystalline lens eye -->
      <path d="M12 50 C26 30 74 30 88 50 C74 70 26 70 12 50 Z" stroke="${color}" stroke-width="2.2" fill="none"/>
      <circle cx="50" cy="50" r="17" stroke="${color}" stroke-width="1.8" stroke-dasharray="2 3"/>
      <circle cx="50" cy="50" r="8" fill="${color}" opacity="0.3"/>
      <circle cx="50" cy="50" r="4" fill="${color}"/>
    </svg>
  `,

  brailleHardwareEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M12 50 C26 30 74 30 88 50 C74 70 26 70 12 50 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <!-- 6 delicate tactile dots in iris -->
      <circle cx="44" cy="40" r="2.5" fill="${color}"/>
      <circle cx="56" cy="40" r="2.5" fill="${color}"/>
      <circle cx="44" cy="50" r="2.5" fill="${color}"/>
      <circle cx="56" cy="50" r="2.5" fill="${color}"/>
      <circle cx="44" cy="60" r="2.5" fill="${color}"/>
      <circle cx="56" cy="60" r="2.5" fill="${color}"/>
    </svg>
  `,

  doubleTickEye: (size = 18, color = '#34D399') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 60" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <!-- Twin ethereal check eyes -->
      <path d="M15 32 L32 48 L65 14" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M42 32 L56 46 L88 14" stroke="${color}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,

  audioWaveEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M14 50 C28 32 72 32 86 50 C72 68 28 68 14 50 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <line x1="42" y1="44" x2="42" y2="56" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="50" y1="38" x2="50" y2="62" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
      <line x1="58" y1="44" x2="58" y2="56" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `,

  prevEye: (size = 18, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M14 50 C28 32 72 32 86 50 C72 68 28 68 14 50 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <circle cx="40" cy="50" r="10" stroke="${color}" stroke-width="1.8"/>
      <path d="M42 45 L36 50 L42 55" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,

  nextEye: (size = 18, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M14 50 C28 32 72 32 86 50 C72 68 28 68 14 50 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <circle cx="60" cy="50" r="10" stroke="${color}" stroke-width="1.8"/>
      <path d="M58 45 L64 50 L58 55" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,

  teardropEye: (size = 18, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M14 46 C28 28 72 28 86 46 C72 64 28 64 14 46 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <!-- Soft pearl tear -->
      <path d="M50 54 C45 62 42 67 42 72 C42 77 45 81 50 81 C55 81 58 77 58 72 C58 67 55 62 50 54 Z" fill="${color}" opacity="0.8"/>
    </svg>
  `,

  sparkleEye: (size = 20, color = 'currentColor') => `
    <svg width="${size}" height="${size}" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" class="ethereal-icon">
      <path d="M12 50 C26 30 74 30 88 50 C74 70 26 70 12 50 Z" stroke="${color}" stroke-width="2" fill="none"/>
      <!-- Starlight iris -->
      <path d="M50 34 Q50 50 66 50 Q50 50 50 66 Q50 50 34 50 Q50 50 50 34 Z" fill="${color}"/>
    </svg>
  `
};

function renderEtherealIcon(name, size = 20, color = 'currentColor') {
  if (ETHEREAL_ICONS[name]) {
    return ETHEREAL_ICONS[name](size, color);
  }
  return ETHEREAL_ICONS.divineEye(size, color);
}
