import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { interactiveMeshes, registerSlot } from '../core/slots.js';
import {
  createDragonShroudTex,
  godlikeTopTex,
  megDashTex,
  m2BarTex,
  godlikeTriTex,
  cpuIhsTex,
  cpuPcbTex,
  ramSideTex,
  samsungSsdTex,
  crucialSsdTex,
  gpuBackplateTex,
  proSpunHubTex,
  proNvidiaBrandTex,
  proStereoSyncTex,
  proBackplateTex,
  goldFingersTex,
  psuHoloSideTex,
  aioTexture,
  ups1LcdTexture,
} from '../core/textures.js';
import {
  matteBlack,
  brushedAlum,
  chromeMat,
  champagneGoldMat,
  addContactAO,
  addCable,
  cableMat,
} from '../core/materials.js';
import { createMarsrhinoV30 } from './centerDesk.js';

export function buildPcWorkstation() {
  const rightDesk = createMarsrhinoV30(1.85, 0.78);
  rightDesk.rotation.y = -Math.PI / 2;
  rightDesk.position.set(1.52, 0, 0.48);
  scene.add(rightDesk);

  const pcGroup = new THREE.Group();
  pcGroup.position.set(1.52, 0.77, 0.22);
  pcGroup.rotation.y = -0.32;
  scene.add(pcGroup);
  registerSlot('pc', scene, pcGroup, 0.58);

  const pcParts = [];
  const spinningFans = [];
  const ramLedMats = [];
  const gpuRgbMats = [];
  const caseArgbMats = [];

  function registerPcPart(obj, explodeOffset, name, shortLabel, spec, price) {
    obj.userData = { action: 'inspectPart', name, spec, price, tip: `${name}（點擊檢視規格）` };
    obj.traverse(c => {
      if (c.isMesh) {
        c.castShadow = true; c.receiveShadow = true;
        c.userData = obj.userData;
      }
    });
    pcParts.push({
      mesh: obj,
      basePos: obj.position.clone(),
      explodeOffset: new THREE.Vector3(...explodeOffset),
      name,
      shortLabel,
      spec,
      price,
    });
    pcGroup.add(obj);
    interactiveMeshes.push(obj);
  }

  // --- MEG MAESTRO 900R 270° PANORAMIC CHASSIS ---
  const caseX = 0.28, caseY = 0.56, caseZ = 0.54;
  const cBottom = new THREE.Mesh(new THREE.BoxGeometry(caseX, 0.032, caseZ), matteBlack); cBottom.position.set(0, 0.016, 0);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(caseX, 0.026, caseZ), matteBlack); cTop.position.set(0, caseY - 0.013, 0);
  const cRearWall = new THREE.Mesh(new THREE.BoxGeometry(caseX, caseY, 0.018), matteBlack); cRearWall.position.set(0, caseY / 2, -caseZ / 2 + 0.009);
  const mbTray = new THREE.Mesh(new THREE.BoxGeometry(0.012, caseY - 0.06, caseZ - 0.06), new THREE.MeshStandardMaterial({ color: 0x1b1f28, roughness: 0.42, metalness: 0.65 }));
  mbTray.position.set(0.075, caseY / 2, -0.01);

  const rightLouver = new THREE.Group();
  rightLouver.position.set(caseX / 2 - 0.006, caseY / 2, 0);
  rightLouver.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, caseY - 0.02, caseZ - 0.02), matteBlack));
  for (let i = 0; i < 12; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.32), brushedAlum);
    slat.position.set(0.002, -0.18 + i * 0.032, 0.06);
    rightLouver.add(slat);
  }
  const goldCaseBar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.022, 0.34), champagneGoldMat);
  goldCaseBar.position.set(0.004, 0, 0.06); rightLouver.add(goldCaseBar);

  const goldTopTrim = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, caseZ - 0.04), champagneGoldMat); goldTopTrim.position.set(-caseX / 2 + 0.008, caseY - 0.032, 0);
  const goldBotTrim = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, caseZ - 0.04), champagneGoldMat); goldBotTrim.position.set(-caseX / 2 + 0.008, 0.038, 0);
  const frontPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, caseY, 0.04), matteBlack); frontPillar.position.set(0.08, caseY / 2, caseZ / 2 - 0.02);
  const megPlate = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.085), champagneGoldMat); megPlate.position.set(-caseX / 2 - 0.004, 0.04, 0.16);
  pcGroup.add(cBottom, cTop, cRearWall, mbTray, rightLouver, goldTopTrim, goldBotTrim, frontPillar, megPlate);
  // Detached tabletop Contact AO persists even when PC tower is replaced by custom .glb
  addContactAO(scene, caseX + 0.10, caseZ + 0.10, 1.52, 0.22, 0.772, 0.42, -0.32, { isDetail: true });

  function createCaseFan(radius = 0.056, glowHex = 0xf4c86a) {
    const fg = new THREE.Group();
    fg.add(new THREE.Mesh(new THREE.BoxGeometry(radius * 2.1, 0.016, radius * 2.1), matteBlack));
    const rotor = new THREE.Group();
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: glowHex, emissiveIntensity: 2.0, roughness: 0.2 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: glowHex, emissiveIntensity: 0.75, transparent: true, opacity: 0.88, roughness: 0.24 });
    caseArgbMats.push(hubMat, bladeMat);
    rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.34, radius * 0.34, 0.014, 20), hubMat));
    for (let b = 0; b < 7; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.72, 0.004, radius * 0.24), bladeMat);
      const ang = (b / 7) * Math.PI * 2;
      blade.position.set(Math.cos(ang) * radius * 0.56, 0, Math.sin(ang) * radius * 0.56);
      blade.rotation.y = -ang; blade.rotation.x = 0.42;
      rotor.add(blade);
    }
    fg.add(rotor); spinningFans.push({ mesh: rotor, axis: 'y', dir: 1 });
    return fg;
  }
  [-0.145, 0, 0.145].forEach(fz => {
    const f = createCaseFan(0.054, 0xf4c86a);
    f.position.set(-0.025, 0.04, fz);
    pcGroup.add(f);
  });

  // 1. 270° Curved Panoramic Tempered Glass
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe, transparent: true, opacity: 0.22,
    roughness: 0.04, metalness: 0.08, clearcoat: 1.0, ior: 1.5,
  });
  const glassGroup = new THREE.Group();
  const gSide = new THREE.Mesh(new THREE.BoxGeometry(0.008, caseY - 0.06, caseZ - 0.07), glassMat);
  gSide.position.set(-caseX / 2, caseY / 2, -0.025);
  const gFront = new THREE.Mesh(new THREE.BoxGeometry(caseX - 0.10, caseY - 0.06, 0.008), glassMat);
  gFront.position.set(-0.04, caseY / 2, caseZ / 2);
  const gCorner = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, caseY - 0.06, 16, 1, true, Math.PI, Math.PI / 2), glassMat);
  gCorner.position.set(-caseX / 2 + 0.036, caseY / 2, caseZ / 2 - 0.036);
  glassGroup.add(gSide, gFront, gCorner);
  registerPcPart(glassGroup, [-0.62, 0.02, 0.10], 'MSI MEG MAESTRO 900R 全景曲面玻璃', 'MAESTRO 900R 曲面玻璃', '270° 一體式強化曲面玻璃＋拉絲香檳金內框飾條，底部預裝 3 顆 120mm 反向 ARGB 進氣扇。', 'NT$ 22,990');

  // 2. MSI MEG X870E GODLIKE MAX Motherboard
  const moboGroup = new THREE.Group();
  moboGroup.position.set(0.058, 0.305, -0.045);
  moboGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.33, 0.31), new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.5, metalness: 0.28 })));
  const ioShroud = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.145, 0.072), matteBlack);
  ioShroud.position.set(-0.022, 0.078, -0.112); moboGroup.add(ioShroud);
  const dragonFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.068, 0.138),
    new THREE.MeshStandardMaterial({ map: createDragonShroudTex(), emissive: 0xf5b942, emissiveMap: createDragonShroudTex(), emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.65 })
  );
  dragonFace.rotation.y = -Math.PI / 2; dragonFace.position.set(-0.040, 0.078, -0.112); moboGroup.add(dragonFace);
  const vrmTop = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.042, 0.138), matteBlack);
  vrmTop.position.set(-0.020, 0.135, -0.002); moboGroup.add(vrmTop);
  const vrmTopFace = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.036), new THREE.MeshStandardMaterial({ map: godlikeTopTex, roughness: 0.3, metalness: 0.65 }));
  vrmTopFace.rotation.y = -Math.PI / 2; vrmTopFace.position.set(-0.036, 0.135, -0.002); moboGroup.add(vrmTopFace);
  const megCover = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.158, 0.062), matteBlack);
  megCover.position.set(-0.018, 0.072, 0.118); moboGroup.add(megCover);
  const megFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.056, 0.150),
    new THREE.MeshStandardMaterial({ map: megDashTex, emissive: 0xf5b942, emissiveMap: megDashTex, emissiveIntensity: 0.42, roughness: 0.2, metalness: 0.45 })
  );
  megFace.rotation.y = -Math.PI / 2; megFace.position.set(-0.032, 0.072, 0.118); moboGroup.add(megFace);
  const am5Frame = new THREE.Mesh(new THREE.BoxGeometry(0.010, 0.066, 0.064), chromeMat);
  am5Frame.position.set(-0.010, 0.062, -0.015); moboGroup.add(am5Frame);
  for (let d = 0; d < 4; d++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.136, 0.006), matteBlack);
    slot.position.set(-0.010, 0.062, 0.036 + d * 0.013); moboGroup.add(slot);
  }
  const m2Bar = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.030, 0.19), matteBlack);
  m2Bar.position.set(-0.014, -0.012, -0.038); moboGroup.add(m2Bar);
  const m2Face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.184, 0.026),
    new THREE.MeshStandardMaterial({ map: m2BarTex, emissive: 0xf5b942, emissiveMap: m2BarTex, emissiveIntensity: 0.48, roughness: 0.22 })
  );
  m2Face.rotation.y = -Math.PI / 2; m2Face.position.set(-0.024, -0.012, -0.038); moboGroup.add(m2Face);
  [-0.048, -0.118, -0.148].forEach(py => {
    const pcie = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.012, 0.118), chromeMat);
    pcie.position.set(-0.012, py, -0.052); moboGroup.add(pcie);
  });
  const chipArmor = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.10, 0.105), matteBlack);
  chipArmor.position.set(-0.014, -0.102, 0.088); moboGroup.add(chipArmor);
  const triFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.098, 0.094),
    new THREE.MeshStandardMaterial({ map: godlikeTriTex, emissive: 0xf5b942, emissiveMap: godlikeTriTex, emissiveIntensity: 0.55, roughness: 0.24 })
  );
  triFace.rotation.y = -Math.PI / 2; triFace.position.set(-0.024, -0.102, 0.088); moboGroup.add(triFace);

  registerPcPart(moboGroup, [-0.15, 0.0, 0.0], 'MSI MEG X870E GODLIKE MAX 主機板', 'X870E GODLIKE MAX', 'E-ATX 旗艦主機板，金龍鏡面 I/O 裝甲、24+2+1 相供電、MEG 動態副螢幕與雙 10G/5G 網卡。', 'NT$ 36,990');

  // 3. AMD Ryzen 9 9950X3D2
  const cpuGroup = new THREE.Group();
  cpuGroup.position.set(0.044, 0.367, -0.060);
  const cpuPcb = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.052, 0.052), new THREE.MeshStandardMaterial({ map: cpuPcbTex, roughness: 0.4, metalness: 0.25 }));
  const cpuIhs = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.044, 0.044), chromeMat); cpuIhs.position.x = -0.005;
  const cpuTop = new THREE.Mesh(new THREE.PlaneGeometry(0.042, 0.042), new THREE.MeshStandardMaterial({ map: cpuIhsTex, roughness: 0.26, metalness: 0.72 }));
  cpuTop.rotation.y = -Math.PI / 2; cpuTop.position.x = -0.009;
  cpuGroup.add(cpuPcb, cpuIhs, cpuTop);
  registerPcPart(cpuGroup, [-0.27, 0.05, -0.04], 'AMD Ryzen 9 9950X3D2 處理器', '9950X3D2 CPU', '16核 32執行緒，雙 3D V-Cache，4.3GHz (↑5.6GHz)，AM5 八缺口金屬上蓋與藍綠 PCB。', 'NT$ 31,450');

  // 4. 4× G.SKILL Trident Z5 Neo RGB 256GB
  const ramGroup = new THREE.Group();
  ramGroup.position.set(0.032, 0.367, 0.011);
  const ramSideMat = new THREE.MeshStandardMaterial({ map: ramSideTex, roughness: 0.26, metalness: 0.78 });
  for (let i = 0; i < 4; i++) {
    const stick = new THREE.Group();
    stick.position.z = -0.020 + i * 0.013;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.132, 0.0065), [matteBlack, matteBlack, matteBlack, matteBlack, ramSideMat, ramSideMat]);
    const lmat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: new THREE.Color().setHSL((i * 0.18) % 1, 0.95, 0.56),
      emissiveIntensity: 2.0, roughness: 0.18,
    });
    ramLedMats.push({ mat: lmat, offset: i * 0.16 });
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.128, 0.0058), lmat);
    diffuser.position.x = -0.021;
    stick.add(body, diffuser); ramGroup.add(stick);
  }
  registerPcPart(ramGroup, [-0.29, 0.06, 0.11], '芝奇 Trident Z5 Neo RGB 256GB (64G×4)', '256GB DDR5 RGB', '型號 F5-6000J3644D64GX4-TZ5NR，DDR5-6000 CL36 AMD EXPO，拉絲黑鋁散熱片＋全彩 RGB 導光條。', 'NT$ 205,000');

  // 5. Dual PCIe 5.0 NVMe SSDs
  const ssdGroup = new THREE.Group();
  ssdGroup.position.set(0.040, 0.258, -0.055);
  const samTopMat = new THREE.MeshStandardMaterial({ map: samsungSsdTex, roughness: 0.28, metalness: 0.72 });
  const samSsd = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.095), [matteBlack, samTopMat, matteBlack, matteBlack, matteBlack, matteBlack]);
  samSsd.position.y = 0.018;
  const cruTopMat = new THREE.MeshStandardMaterial({ map: crucialSsdTex, roughness: 0.30, metalness: 0.70 });
  const cruSsd = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.028, 0.095), [matteBlack, cruTopMat, matteBlack, matteBlack, matteBlack, matteBlack]);
  cruSsd.position.y = -0.032;
  const cruLed = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.030), new THREE.MeshStandardMaterial({ color: 0xf9a8d4, emissive: 0xec4899, emissiveIntensity: 2.4 }));
  cruLed.position.set(-0.009, -0.032, 0);
  ssdGroup.add(samSsd, cruSsd, cruLed);
  registerPcPart(ssdGroup, [-0.27, -0.02, 0.14], '三星 9100 PRO 8TB + 美光 T710 4TB', '雙 Gen5 SSD 12TB', '12TB PCIe 5.0 NVMe 雙碟（讀寫 14,800 MB/s），含原廠鋁擠散熱片與 T710 粉紅發光燈條。', 'NT$ 102,199');

  // 6. MSI MEG CoreLiquid E15 360 AIO Block
  const aioGroup = new THREE.Group();
  aioGroup.position.set(0.004, 0.367, -0.060);
  const aioBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.088, 0.125), brushedAlum);
  const aioScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.118, 0.078),
    new THREE.MeshStandardMaterial({ map: aioTexture, emissive: 0xffffff, emissiveMap: aioTexture, emissiveIntensity: 0.95, roughness: 0.14 })
  );
  aioScreen.rotation.y = -Math.PI / 2; aioScreen.position.x = -0.025;
  [-0.018, 0.018].forEach(hz => {
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.008, 0.04, hz),
      new THREE.Vector3(-0.03, 0.09, hz + 0.06),
      new THREE.Vector3(0.0, 0.14, hz + 0.12),
    ]);
    aioGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 16, 0.0065, 8, false), matteBlack));
  });
  aioGroup.add(aioBody, aioScreen);
  registerPcPart(aioGroup, [-0.41, 0.12, -0.07], 'MSI MEG CoreLiquid E15 360 水冷頭', 'E15 360 水冷螢幕', '搭載 6.67 吋曲面液晶螢幕即時監控 9950X3D2 溫度與功耗，配雙編織防漏水冷管。', 'NT$ 13,990');

  // 7. Top 360mm Radiator + 3× 7-Blade RGB Fans
  const radGroup = new THREE.Group();
  radGroup.position.set(-0.015, 0.515, -0.01);
  radGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.028, 0.40), matteBlack));
  [-0.128, 0, 0.128].forEach(fz => {
    const f = createCaseFan(0.055, 0x38bdf8);
    f.position.set(0, -0.022, fz);
    radGroup.add(f);
  });
  registerPcPart(radGroup, [0.0, 0.26, 0.0], '360mm 旗艦水冷排與三顆 ARGB 風扇', '360mm 水冷排', '高密度鋁質冷排配三顆 7 葉高風壓風扇，隨負載自動拉升轉速。', '含於水冷套組');

  // 8. MSI GeForce RTX 5090 32G GAMING TRIO OC (PCI_E1)
  const gpu5090 = new THREE.Group();
  gpu5090.position.set(-0.016, 0.258, -0.052);
  gpu5090.add(new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.052, 0.355), brushedAlum));
  const bpPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.352, 0.132),
    new THREE.MeshStandardMaterial({ map: gpuBackplateTex, metalness: 0.72, roughness: 0.28 })
  );
  bpPlane.rotation.x = -Math.PI / 2; bpPlane.rotation.z = Math.PI / 2; bpPlane.position.y = 0.027;
  gpu5090.add(bpPlane);
  const msiEdgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.036, 0.16), matteBlack);
  msiEdgeBar.position.set(-0.068, 0.004, -0.04); gpu5090.add(msiEdgeBar);
  for (let i = -1; i <= 1; i++) {
    const cMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x818cf8, emissiveIntensity: 2.5 });
    gpuRgbMats.push(cMat);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.026, 0.008), cMat);
    bar.position.set(-0.071, 0.004, 0.05 + i * 0.015);
    bar.rotation.x = 0.35;
    gpu5090.add(bar);
  }
  const tailLedMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x38bdf8, emissiveIntensity: 2.4 });
  gpuRgbMats.push(tailLedMat);
  const tailShield = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.034, 0.008), tailLedMat);
  tailShield.position.set(0, 0, 0.178); gpu5090.add(tailShield);
  [-0.11, 0, 0.11].forEach((fz, idx) => {
    const rotor = new THREE.Group(); rotor.position.set(0, -0.028, fz);
    rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.006, 16), idx === 1 ? chromeMat : champagneGoldMat));
    for (let b = 0; b < 7; b++) {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.003, 0.010), matteBlack);
      const a = (b / 7) * Math.PI * 2;
      bl.position.set(Math.cos(a) * 0.026, 0, Math.sin(a) * 0.026);
      bl.rotation.y = -a; rotor.add(bl);
    }
    rotor.add(new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.003, 8, 24), matteBlack).rotateX(Math.PI / 2));
    gpu5090.add(rotor); spinningFans.push({ mesh: rotor, axis: 'y', dir: idx === 1 ? -1 : 1 });
  });
  [-0.012, 0.012].forEach(hy => {
    const hp = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.33, 8), chromeMat);
    hp.rotation.x = Math.PI / 2; hp.position.set(-0.062, hy, 0); gpu5090.add(hp);
  });
  registerPcPart(gpu5090, [-0.42, 0.03, 0.04], 'MSI RTX 5090 32G GAMING TRIO OC', 'RTX 5090 32G', '32GB GDDR7 旗艦遊戲與剪輯顯卡，三顆 7 葉 STORMFORCE 風扇、RGB 爪痕燈條與幻彩龍紋穿風背板。', 'NT$ 229,990');

  // 9. NVIDIA RTX PRO 6000 Blackwell Max-Q 96GB (PCI_E2)
  function createRTXPro6000Ultra() {
    const wrap = new THREE.Group();
    const inner = new THREE.Group();
    const s = 0.043;
    inner.scale.setScalar(s);
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, -1, 0)
    );
    inner.quaternion.setFromRotationMatrix(basis);
    wrap.add(inner);

    const L = 6.40, H = 2.68, T = 0.96, blowerX = 1.72, blowerR = 0.94;
    const obsidianMat = new THREE.MeshPhysicalMaterial({ color: 0x0d0e11, metalness: 0.78, roughness: 0.24, clearcoat: 0.4, clearcoatRoughness: 0.2 });
    const finGoldMat = new THREE.MeshStandardMaterial({ color: 0xcfb687, metalness: 0.88, roughness: 0.26 });

    const shShape = new THREE.Shape();
    shShape.moveTo(-L / 2, -H / 2); shShape.lineTo(L / 2, -H / 2); shShape.lineTo(L / 2, H / 2); shShape.lineTo(-L / 2, H / 2); shShape.closePath();
    const hole = new THREE.Path(); hole.absarc(blowerX, 0, blowerR, 0, Math.PI * 2, true); shShape.holes.push(hole);
    const shGeo = new THREE.ExtrudeGeometry(shShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.016, bevelSegments: 2, curveSegments: 40 });
    const frontSlab = new THREE.Mesh(shGeo, obsidianMat); frontSlab.position.z = T / 2 - 0.158;
    inner.add(frontSlab);

    const goldRing = new THREE.Mesh(new THREE.TorusGeometry(0.965, 0.025, 16, 48), champagneGoldMat);
    goldRing.position.set(blowerX, 0, T / 2 - 0.005); inner.add(goldRing);

    const waveShape = new THREE.Shape();
    waveShape.moveTo(-L / 2, -T / 2); waveShape.lineTo(L / 2, -T / 2); waveShape.lineTo(L / 2, T / 2);
    waveShape.lineTo(2.85, T / 2);
    waveShape.bezierCurveTo(2.25, T / 2, 1.95, 0.06, 1.25, 0.06);
    waveShape.bezierCurveTo(0.85, 0.06, 0.65, -0.18, 0.15, -0.18);
    waveShape.lineTo(-L / 2, -0.18); waveShape.closePath();
    const topLip = new THREE.Mesh(new THREE.ExtrudeGeometry(waveShape, { depth: 0.09, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 }), obsidianMat);
    topLip.rotation.x = Math.PI / 2; topLip.position.set(0, H / 2 + 0.005, 0);
    inner.add(topLip);

    const stereoPlate = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.03, 0.26), new THREE.MeshStandardMaterial({ map: proStereoSyncTex, metalness: 0.6, roughness: 0.4 }));
    stereoPlate.position.set(-2.40, H / 2 + 0.008, -0.30); inner.add(stereoPlate);

    const nvDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.24), new THREE.MeshBasicMaterial({ map: proNvidiaBrandTex, transparent: true }));
    nvDecal.rotation.x = -Math.PI / 2; nvDecal.position.set(2.54, H / 2 + 0.026, -0.20);
    inner.add(nvDecal);

    const finCount = 68;
    const finInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.038, H - 0.12, T - 0.24), finGoldMat, finCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < finCount; i++) {
      const x = -L / 2 + 0.16 + (i / (finCount - 1)) * (L - 0.36);
      const isBlower = x > 0.65 && x < 2.80;
      dummy.position.set(x, 0, isBlower ? -0.14 : 0.04);
      dummy.scale.set(1, 1, isBlower ? 0.48 : 1.0);
      dummy.updateMatrix();
      finInst.setMatrixAt(i, dummy.matrix);
    }
    inner.add(finInst);

    const blowerWell = new THREE.Mesh(new THREE.CylinderGeometry(blowerR, blowerR, 0.48, 36, 1, true), new THREE.MeshStandardMaterial({ color: 0x090a0d, roughness: 0.75, side: THREE.BackSide }));
    blowerWell.rotation.x = Math.PI / 2; blowerWell.position.set(blowerX, 0, 0.16); inner.add(blowerWell);

    const blowerRotor = new THREE.Group(); blowerRotor.position.set(blowerX, 0, 0.22);
    const bladeCount = 36;
    const bInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.026, 0.34, 0.28), new THREE.MeshStandardMaterial({ color: 0x15171c, metalness: 0.35, roughness: 0.36 }), bladeCount);
    for (let i = 0; i < bladeCount; i++) {
      const ang = (i / bladeCount) * Math.PI * 2;
      dummy.position.set(Math.cos(ang) * 0.735, Math.sin(ang) * 0.735, 0);
      dummy.rotation.set(0, 0, ang + 0.42); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      bInst.setMatrixAt(i, dummy.matrix);
    }
    blowerRotor.add(bInst);
    const hubCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.26, 36), matteBlack); hubCyl.rotation.x = Math.PI / 2;
    const hubCap = new THREE.Mesh(new THREE.CircleGeometry(0.555, 36), new THREE.MeshPhysicalMaterial({ map: proSpunHubTex, metalness: 0.88, roughness: 0.22, clearcoat: 0.4 }));
    hubCap.position.z = 0.132;
    blowerRotor.add(hubCyl, hubCap);
    inner.add(blowerRotor);
    spinningFans.push({ mesh: blowerRotor, axis: 'z', dir: -1 });

    const tailWall = new THREE.Mesh(new THREE.BoxGeometry(0.10, H, T - 0.04), obsidianMat); tailWall.position.set(L / 2 - 0.05, 0, 0);
    const pwrBox = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.22), matteBlack); pwrBox.position.set(L / 2 + 0.01, 0.75, -0.18);
    inner.add(tailWall, pwrBox);

    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, H + 0.14, T + 0.02), chromeMat); bracket.position.set(-L / 2 - 0.02, -0.04, 0);
    inner.add(bracket);
    [0.84, 0.28, -0.28, -0.84].forEach(py => {
      const dp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.16), matteBlack);
      dp.position.set(-L / 2 - 0.04, py, -0.26); inner.add(dp);
    });

    const bpBody = new THREE.Mesh(new THREE.BoxGeometry(L - 0.04, H - 0.04, 0.06), obsidianMat); bpBody.position.set(0, 0, -T / 2 + 0.03);
    const bpFace = new THREE.Mesh(new THREE.PlaneGeometry(L - 0.06, H - 0.06), new THREE.MeshStandardMaterial({ map: proBackplateTex, metalness: 0.72, roughness: 0.32 }));
    bpFace.rotation.y = Math.PI; bpFace.position.set(0, 0, -T / 2 - 0.002);
    const pcieFingers = new THREE.Mesh(new THREE.BoxGeometry(2.10, 0.24, 0.05), new THREE.MeshStandardMaterial({ map: goldFingersTex, metalness: 0.88, roughness: 0.24 }));
    pcieFingers.position.set(-1.10, -H / 2 - 0.11, -T / 2 + 0.16);
    inner.add(bpBody, bpFace, pcieFingers);

    return wrap;
  }

  const gpuPro = createRTXPro6000Ultra();
  gpuPro.position.set(-0.014, 0.182, -0.095);
  registerPcPart(gpuPro, [-0.44, -0.08, -0.06], 'NVIDIA RTX PRO 6000 Blackwell Max-Q 96GB', 'RTX PRO 6000 96G', '96GB GDDR7 ECC 工作站旗艦卡，曜石黑陽極鋁外殼＋香檳金散熱鰭片＋36 葉同心圓拉絲鼓風扇，與 RTX 5090 合體共 128GB VRAM！', 'NT$ 559,000 ~ 586,000');

  // 10. AVerMedia GC575 Live Gamer 4K 2.1 Capture Card (PCI_E3)
  const gc575 = new THREE.Group();
  gc575.position.set(0.012, 0.130, -0.105);
  gc575.add(new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.014, 0.145), matteBlack));
  const gcLed = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.006, 0.085), new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xf43f5e, emissiveIntensity: 2.0 }));
  gcLed.position.set(-0.042, 0, 0); gc575.add(gcLed);
  registerPcPart(gc575, [-0.30, -0.15, -0.14], '圓剛 Live Gamer 4K 2.1 (GC575)', '圓剛 GC575 擷取卡', 'PCIe 擷取卡（4K 144Hz HDR 錄影與實況），已移除 Sound Blaster AE-X 騰出專屬 PCI_E3 插槽。', 'NT$ 7,490');

  // 11. MSI MPG Ai1600TS PCIE5 1600W Titanium PSU
  const psuGroup = new THREE.Group();
  psuGroup.position.set(0.042, 0.075, -0.165);
  const psuSideMat = new THREE.MeshPhysicalMaterial({
    map: psuHoloSideTex, metalness: 0.42, roughness: 0.16,
    clearcoat: 1.0, iridescence: 1.0, iridescenceIOR: 1.45,
  });
  const psuBox = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.086, 0.190), [psuSideMat, psuSideMat, matteBlack, matteBlack, matteBlack, matteBlack]);
  psuGroup.add(psuBox);
  [-0.022, 0.022].forEach(px => {
    const sock = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.016, 0.012), chromeMat);
    sock.position.set(px, 0.014, 0.098); psuGroup.add(sock);
  });
  registerPcPart(psuGroup, [-0.24, -0.20, -0.24], 'MSI MPG Ai1600TS PCIE5 1600W 鈦金電源', 'Ai1600TS 1600W 電源', 'ATX 3.1 / PCIe 5.1 虹彩流光側板，原生雙組 12V-2x6 接頭直供 5090 ＋ PRO 6000 雙卡。', 'NT$ 18,490');

  // Airflow Particles inside PC
  const flowCount = 72;
  const flowPos = new Float32Array(flowCount * 3);
  const flowCol = new Float32Array(flowCount * 3);
  for (let i = 0; i < flowCount; i++) {
    flowPos[i * 3] = (Math.random() - 0.5) * 0.16;
    flowPos[i * 3 + 1] = 0.08 + Math.random() * 0.42;
    flowPos[i * 3 + 2] = (Math.random() - 0.5) * 0.44;
  }
  const flowGeo = new THREE.BufferGeometry();
  flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3));
  flowGeo.setAttribute('color', new THREE.BufferAttribute(flowCol, 3));
  pcGroup.add(new THREE.Points(flowGeo, new THREE.PointsMaterial({ size: 0.016, vertexColors: true, transparent: true, opacity: 0.85 })));

  // =========================================================
  // STAGE 3/4: UPS #1 (2000VA / 1800W Online Pure Sine Wave — Dedicated 110V/20A PC Circuit)
  // Positioned under rightDesk inner side, LCD facing -X toward room interior
  // =========================================================
  const ups1Group = new THREE.Group();
  ups1Group.position.set(1.52, 0, 1.05);
  ups1Group.rotation.y = -Math.PI / 2;
  const ups1Body = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.34, 0.44), matteBlack);
  ups1Body.position.y = 0.17;
  ups1Body.castShadow = true;
  ups1Body.receiveShadow = true;
  // Front bezel + brushed trim + live workload LCD
  const ups1Bezel = new THREE.Mesh(new THREE.BoxGeometry(0.184, 0.32, 0.025), brushedAlum);
  ups1Bezel.position.set(0, 0.17, 0.22);
  const ups1Lcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.13, 0.068),
    new THREE.MeshStandardMaterial({ map: ups1LcdTexture, emissive: 0xffffff, emissiveMap: ups1LcdTexture, emissiveIntensity: 0.85, roughness: 0.18 })
  );
  ups1Lcd.position.set(0, 0.25, 0.234);
  // Lower intake grill slats
  for (let gi = 0; gi < 6; gi++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.012, 0.012), matteBlack);
    bar.position.set(0, 0.06 + gi * 0.024, 0.23);
    ups1Group.add(bar);
  }
  const ups1Led = new THREE.Mesh(
    new THREE.SphereGeometry(0.007, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 2.2 })
  );
  ups1Led.position.set(0.055, 0.195, 0.234);
  ups1Group.add(ups1Body, ups1Bezel, ups1Lcd, ups1Led);
  ups1Group.userData = { action: 'openPcTab', tip: 'UPS #1 2000VA / 1800W 在線式純正弦波（110V/20A 雙卡主機專線）' };
  ups1Group.traverse(c => { if (c.isMesh) c.userData = ups1Group.userData; });
  addContactAO(scene, 0.56, 0.30, 1.52, 1.05, 0.0025, 0.65);
  scene.add(ups1Group);
  interactiveMeshes.push(ups1Group);

  // Stage 3: Right PC Workstation Rear Cabling (PSU -> UPS #1 & DP 2.1 -> Center Desk)
  addCable(scene, [[1.62, 0.85, -0.02], [1.80, 0.72, 0.08], [1.82, 0.42, 0.55], [1.74, 0.18, 1.05]], 0.010, cableMat);
  addCable(scene, [[1.60, 0.92, -0.04], [1.78, 0.68, -0.18], [1.35, 0.68, -0.45], [0.85, 0.68, -1.06]], 0.0085, cableMat);

  return {
    pcGroup,
    pcParts,
    spinningFans,
    ramLedMats,
    gpuRgbMats,
    caseArgbMats,
    glassMat,
    flowGeo,
    flowCount,
  };
}
