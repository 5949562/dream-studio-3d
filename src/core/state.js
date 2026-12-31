export const ROOM_DIMS = {
  roomW: 7.2,
  roomD: 9.2,
  roomH: 3.0,
};

export const SLOT_IDS = [
  'chair',
  'pc',
  'monitor',
  'genelecPair',
  'amphionPair',
  'avaaPair',
  'mpc',
  'nord',
  'bhse',
  'crbn2',
  'diablo',
  'nadac',
  'p20',
  'sofa',
  'nas',
  'micC800G',
  'micM49V',
];

export const isMobileInit =
  window.innerWidth <= 768 ||
  ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth <= 1024);

export const QUALITY_TIERS = {
  perf:     { label: '⚡ 流暢', maxDpr: 1.25, bloom: false, sunShadow: 512,  spotShadow: false, screenInterval: 110, spillBoost: 0.75 },
  balanced: { label: '⚖️ 均衡', maxDpr: 1.5,  bloom: true,  sunShadow: 1024, spotShadow: false, screenInterval: 80,  spillBoost: 1.0  },
  ultra:    { label: '✨ 極致', maxDpr: 2.0,  bloom: true,  sunShadow: 2048, spotShadow: true,  screenInterval: 50,  spillBoost: 1.25 },
};

export const state = {
  quality: isMobileInit ? 'perf' : 'balanced',
  roomMode: 'studio',       // 'studio' | 'gaming'
  rgbTheme: 'purple',       // 'gold' | 'purple' | 'cyan' | 'crimson' | 'aurora'
  windowOpen: true,         // 右側電動聲學景觀窗開合
  windowOpenTarget: 1,
  windowOpenCurrent: 1,
  timeOfDay: 'day',         // 'day' | 'sunset' | 'night'
  screenMode: 'daw',        // 'daw' | 'game' | 'ai' | 'promo'
  workload: 'idle',         // 'idle' | 'game' | 'ai'
  explodeTarget: 0,
  explodeCurrent: 0,
  showLabels: true,
  showWaves: false,
  nasOpen: false,
  navMode: 'orbit',         // 'orbit' | 'fps'
  beatPlaying: false,
  audioLevel: 0,
  faderLevels: [0.82, 0.75, 0.65, 0.80, 0.72, 0.88],
  knobVol: 0.78,
  knobGain: 0.5,
  knobFilter: 0.7,
};

export const RGB_THEMES = {
  gold:    { primary: 0xf4c86a, secondary: 0xd9a44a },
  purple:  { primary: 0xa855f7, secondary: 0x06b6d4 },
  cyan:    { primary: 0x06b6d4, secondary: 0x3b82f6 },
  crimson: { primary: 0xf43f5e, secondary: 0xf97316 },
  aurora:  { primary: 0xd946ef, secondary: 0x10b981 },
};

export const TIME_PRESETS = {
  day: {
    label: '☀️ 白天晴朗窗景',
    sunPos: [10.8, 6.4, -1.6],
    sunColor: 0xfff6e5,
    sunIntensity: 2.65,
    areaColor: 0xcce8ff,
    areaIntensity: 3.1,
    hemiSky: 0xdff0ff,
    hemiGround: 0x24201c,
    hemiBoost: 0.34,
    envIntensity: 0.96,
    shaftColor: 0xfff4d6,
    shaftOpacity: 0.085,
    skylineEmissive: 0.06,
    skylineTint: 0x6c86a3,
    mountainColor: 0x455c78,
    beaconIntensity: 0.15,
  },
  sunset: {
    label: '🌅 黃昏夕陽斜射',
    sunPos: [12.0, 2.55, -2.5],
    sunColor: 0xff8b3d,
    sunIntensity: 3.0,
    areaColor: 0xff9b54,
    areaIntensity: 2.5,
    hemiSky: 0xffb37a,
    hemiGround: 0x201518,
    hemiBoost: 0.20,
    envIntensity: 0.88,
    shaftColor: 0xff9442,
    shaftOpacity: 0.125,
    skylineEmissive: 0.45,
    skylineTint: 0x34263b,
    mountainColor: 0x2d1f38,
    beaconIntensity: 1.2,
  },
  night: {
    label: '🌙 夜晚城市月色',
    sunPos: [10.2, 5.4, -1.4],
    sunColor: 0x7aa7ff,
    sunIntensity: 0.62,
    areaColor: 0x3458b8,
    areaIntensity: 0.72,
    hemiSky: 0x2c4278,
    hemiGround: 0x0b0e16,
    hemiBoost: 0.04,
    envIntensity: 0.72,
    shaftColor: 0x7cb0ff,
    shaftOpacity: 0.025,
    skylineEmissive: 1.55,
    skylineTint: 0x101626,
    mountainColor: 0x0b101d,
    beaconIntensity: 2.6,
  },
};

export const WORKLOADS = {
  idle: { watt: 158,  cpuT: 42, gpuT: 36, vram: '6.4 / 128 GB',   perf: '靜音待機',     fanSpeed: 4.0, flowSpeed: 0.5, wattClass: 'text-emerald-400' },
  game: { watt: 870,  cpuT: 68, gpuT: 66, vram: '24.8 / 128 GB',  perf: '5K2K 165 FPS', fanSpeed: 12,  flowSpeed: 1.7, wattClass: 'text-cyan-400' },
  ai:   { watt: 1321, cpuT: 84, gpuT: 79, vram: '112.6 / 128 GB', perf: '70B ~52 t/s',  fanSpeed: 22,  flowSpeed: 3.2, wattClass: 'text-rose-400' },
};

export const CAM_PRESETS = {
  overview: { pos: [0, 4.1, 5.8],       target: [0, 1.0, -0.5] },
  center:   { pos: [0, 1.48, 1.02],     target: [0, 1.05, -1.2] },
  monitor:  { pos: [0.42, 1.24, -0.02], target: [0, 1.12, -1.02] },
  pc:       { pos: [0.48, 1.22, 0.72],  target: [1.32, 1.08, 0.22] },
  music:    { pos: [-0.35, 1.55, 0.75], target: [-1.52, 0.90, 0.35] },
  speakers: { pos: [0, 1.65, 2.2],      target: [0, 1.15, -2.5] },
  nas:      { pos: [1.35, 1.45, 1.55],  target: [2.55, 0.85, 2.75] },
  window:   { pos: [-0.85, 1.52, 0.85], target: [3.60, 1.55, -0.75] },
};
