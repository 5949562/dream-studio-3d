export const interactiveMeshes = [];
export const customSlots = {};

export const SLOT_INTERACTIONS = {
  monitor: { action: 'cycleScreen', tip: 'LG UltraGear 45GX950A-B（自訂模型｜點擊切換畫面）' },
  mpc:     { action: 'openMpc',     tip: 'AKAI MPC LIVE III（自訂模型｜點擊開啟 16 鼓墊）' },
  nord:    { action: 'openMpc',     tip: 'Nord Stage 4（自訂模型｜點擊試彈和弦）' },
  pc:      { action: 'openPcTab',   tip: 'MSI MEG MAESTRO 900R（自訂模型｜點擊開啟主機面板）' },
  nas:     { action: 'toggleNas',   tip: 'Synology DS1823xs+（自訂模型）' },
};

export function defaultSlotParams() {
  return { scale: 1, rotY: 0, posX: 0, posY: 0, posZ: 0, brightness: 1, roughnessOffset: 0 };
}

export function registerSlot(id, parent, defaultGroup, targetSize) {
  customSlots[id] = {
    id,
    isPair: false,
    entries: [
      {
        parent,
        defaultGroup,
        basePos: defaultGroup.position.clone(),
        baseRot: defaultGroup.rotation.clone(),
        side: 0,
      },
    ],
    customGroups: [],
    targetSize,
    fileName: '',
    byteSize: 0,
    source: 'builtin', // 'builtin' | 'static' | 'idb'
    ...defaultSlotParams(),
  };
}

export function registerPairedSlot(id, pairEntries, targetSize) {
  customSlots[id] = {
    id,
    isPair: true,
    entries: pairEntries.map(e => ({
      parent: e.parent,
      defaultGroup: e.defaultGroup,
      basePos: e.defaultGroup.position.clone(),
      baseRot: e.defaultGroup.rotation.clone(),
      side: e.side, // -1 = Left, +1 = Right
    })),
    customGroups: [],
    targetSize,
    fileName: '',
    byteSize: 0,
    source: 'builtin', // 'builtin' | 'static' | 'idb'
    ...defaultSlotParams(),
  };
}

export function disposeObject3D(objs) {
  const list = Array.isArray(objs) ? objs : [objs];
  const geos = new Set();
  const mats = new Set();
  const texs = new Set();
  list.forEach(obj => {
    if (!obj) return;
    obj.traverse(child => {
      if (child.isMesh) {
        if (child.geometry) geos.add(child.geometry);
        const mArr = Array.isArray(child.material) ? child.material : [child.material];
        mArr.forEach(mat => {
          if (!mat) return;
          mats.add(mat);
          Object.values(mat).forEach(val => {
            if (val && val.isTexture) texs.add(val);
          });
        });
      }
    });
  });
  geos.forEach(g => g.dispose());
  texs.forEach(t => t.dispose());
  mats.forEach(m => m.dispose());
}

export function removeCustomInteractive(customGroup) {
  if (!customGroup) return;
  const idx = interactiveMeshes.indexOf(customGroup);
  if (idx !== -1) interactiveMeshes.splice(idx, 1);
}
