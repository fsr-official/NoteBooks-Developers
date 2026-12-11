export type ChapterRange = Readonly<{
  start: number;
  end: number;
}>;

export const CH_HERO: ChapterRange = { start: 0, end: 0.2 };
export const CH_PARSE: ChapterRange = { start: 0.2, end: 0.45 };
export const CH_BIND: ChapterRange = { start: 0.45, end: 0.72 };
export const CH_OPEN: ChapterRange = { start: 0.72, end: 1 };

export const CHAPTER_RANGES = [CH_HERO, CH_PARSE, CH_BIND, CH_OPEN] as const;
export const STORY_SCROLL_PAGES = CHAPTER_RANGES.length;
export const SCROLL_DAMPING = 0.15;
export const MOBILE_BREAKPOINT = 760;

export const LANDING_URLS = {
  webClient: "https://notebooks-framework.vercel.app",
  electronLatestRelease:
    "https://github.com/fsr-official/NoteBooks-Electron/releases/latest",
} as const;

export const HERO_MOTION = {
  easingStart: 0,
  easingEnd: 1,
  layerDepth: 0.16,
  staticLayerDepth: 0.12,
  floatAmplitude: 0.035,
  floatFrequency: 0.28,
  parallaxRotation: 0.035,
  parallaxDamping: 2.4,
  formulaDriftX: 0.28,
  formulaDriftY: 0.24,
  centralExclusionX: 1.9,
  centralExclusionY: 2.15,
} as const;

export const HERO_FORMULAS = {
  atlasGridSize: 5,
  atlasCellSize: 128,
  mobileGlyphCount: 32,
  planeWidth: 0.34,
  planeHeight: 0.38,
  characterAdvance: 0.16,
  glyphRows: [
    { text: "∫Σ∂", center: [-4.8, 2.45, -1.4], scale: 0.82, phase: 0.2, speed: 1.05 },
    { text: "αβγΔ", center: [4.25, 2.15, -1.35], scale: 0.78, phase: 1.7, speed: 0.96 },
    { text: "€$£¥", center: [-4.35, -2.05, -1.1], scale: 0.86, phase: 2.6, speed: 1.12 },
    { text: "πΩλμ", center: [4.1, -1.85, -0.7], scale: 0.74, phase: 3.9, speed: 0.88 },
    { text: "θΞφ", center: [0.1, 3.05, -1.7], scale: 0.72, phase: 5.1, speed: 1.18 },
    { text: "∞≈≠", center: [-5.15, 0.35, -2.1], scale: 0.62, phase: 6.2, speed: 1.02 },
    { text: "₹₿€", center: [5.05, 0.65, -1.9], scale: 0.64, phase: 7.1, speed: 0.92 },
    { text: "2026", center: [-3.15, 3.65, -2.4], scale: 0.68, phase: 8.3, speed: 1.08 },
    { text: "ηκρσ", center: [3.35, 3.55, -2.2], scale: 0.66, phase: 9.4, speed: 0.86 },
    { text: "∇×∮", center: [-2.85, -3.15, -2.5], scale: 0.64, phase: 10.2, speed: 1.14 },
    { text: "₽₩₪", center: [2.95, -3.28, -2.3], scale: 0.68, phase: 11.4, speed: 0.98 },
    { text: "ΓΛΨ", center: [-4.95, -0.95, -1.8], scale: 0.56, phase: 13.3, speed: 0.94 },
    { text: "≡±√", center: [5.1, -0.55, -2.2], scale: 0.58, phase: 14.2, speed: 1.16 },
    { text: "ωχυ", center: [-1.45, 2.05, -2.8], scale: 0.54, phase: 15.1, speed: 0.9 },
    { text: "¦§¶", center: [1.55, -0.95, -2.6], scale: 0.52, phase: 16.3, speed: 1.04 },
    { text: "¥$¢", center: [-5.6, -2.75, -2.0], scale: 0.56, phase: 17.2, speed: 0.91 },
    { text: "ΟΡΤ", center: [5.6, 2.78, -2.4], scale: 0.54, phase: 18.4, speed: 1.07 },
    { text: "∑", center: [-5.9, 1.55, -2.8], scale: 0.66, phase: 19.2, speed: 0.89 },
    { text: "ƒ", center: [-4.25, 3.15, -2.2], scale: 0.62, phase: 20.1, speed: 1.09 },
    { text: "€", center: [-3.4, 1.15, -1.9], scale: 0.74, phase: 21.2, speed: 0.93 },
    { text: "Ψ", center: [3.6, 1.42, -2.9], scale: 0.64, phase: 22.1, speed: 1.13 },
    { text: "₿", center: [5.7, -1.55, -2.1], scale: 0.72, phase: 23.4, speed: 0.95 },
    { text: "∅", center: [-5.55, -1.25, -2.7], scale: 0.68, phase: 24.1, speed: 1.05 },
    { text: "λ", center: [-2.35, -3.65, -2.2], scale: 0.62, phase: 25.3, speed: 0.87 },
    { text: "µ", center: [2.55, 3.25, -2.8], scale: 0.64, phase: 26.1, speed: 1.15 },
    { text: "∂", center: [5.2, 3.65, -1.8], scale: 0.66, phase: 27.4, speed: 0.91 },
    { text: "₹", center: [-5.15, -3.45, -2.9], scale: 0.7, phase: 28.2, speed: 1.08 },
    { text: "※", center: [4.45, -3.48, -2.3], scale: 0.58, phase: 29.1, speed: 0.97 },
    { text: "Δ", center: [-1.7, 3.72, -2.6], scale: 0.64, phase: 30.3, speed: 1.11 },
    { text: "Ξ", center: [1.9, -3.82, -2.5], scale: 0.62, phase: 31.2, speed: 0.88 },
    { text: "£", center: [-6.05, 3.0, -2.7], scale: 0.68, phase: 32.4, speed: 1.02 },
    { text: "π", center: [6.0, -2.95, -2.7], scale: 0.72, phase: 33.1, speed: 0.94 },
    { text: "Ω", center: [-3.75, -2.15, -2.2], scale: 0.66, phase: 34.3, speed: 1.12 },
    { text: "β", center: [3.75, -2.05, -2.4], scale: 0.64, phase: 35.2, speed: 0.86 },
    { text: "¥", center: [-5.75, 0.15, -2.9], scale: 0.62, phase: 36.4, speed: 1.07 },
    { text: "∞", center: [5.75, 0.05, -2.8], scale: 0.72, phase: 37.1, speed: 0.99 },
  ],
  glyphCharacters: [
    "∫","Σ","∂","α","β","γ","Δ","€","$","£","¥","π","Ω","λ","μ","θ","Ξ","φ",
    "∞","≈","≠","₹","₿","2026","η","κ","ρ","σ","∇","×","∮","₽","₩","₪","d","²",
    "/","t","Γ","Λ","Ψ","≡","±","√","ω","χ","υ","¦","§","¶","¢","Ο","Ρ","Τ",
  ],
} as const;

export function progressWithinRange(progress: number, range: ChapterRange) {
  const span = range.end - range.start;
  return Math.min(
    HERO_MOTION.easingEnd,
    Math.max(
      HERO_MOTION.easingStart,
      (progress - range.start) / span,
    ),
  );
}
