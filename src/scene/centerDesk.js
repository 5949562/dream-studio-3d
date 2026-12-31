import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { state } from '../core/state.js';
import { interactiveMeshes, registerSlot } from '../core/slots.js';
import {
  screenTexture,
  lgRearLogoTex,
  lgStandBackTex,
  createSslPanelTex,
} from '../core/textures.js';
import {
  carbonDeskMat,
  matteBlack,
  brushedAlum,
  chromeMat,
  champagneGoldMat,
  underglowMat,
  lgLedMat,
  addContactAO,
  addCable,
  cableMat,
} from '../core/materials.js';

export function createMarsrhinoV30(w = 1.75, d = 0.78) {
  const g = new THREE.Group();
  const rearDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d * 0.42), brushedAlum);
  rearDeck.position.set(0, 0.75, -d * 0.29); rearDeck.castShadow = true; rearDeck.receiveShadow = true;
  const frontDeck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.038, d * 0.58), carbonDeskMat);
  frontDeck.position.set(0, 0.748, d * 0.21); frontDeck.rotation.x = 0.04; frontDeck.castShadow = true; frontDeck.receiveShadow = true;
  const lcd = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.025, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0ea5e9, emissiveIntensity: 1.4 })
  );
  lcd.position.set(w / 2 - 0.16, 0.72, d / 2 - 0.02);
  const glow = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.015, 0.02), underglowMat);
  glow.position.set(0, 0.72, -d / 2 + 0.02);

  // Stage 3: Rear under-desk steel cable management trough
  const cableTray = new THREE.Mesh(new THREE.BoxGeometry(w - 0.42, 0.055, 0.12), matteBlack);
  cableTray.position.set(0, 0.67, -d * 0.34);

  g.add(rearDeck, frontDeck, lcd, glow, cableTray);

  [-w / 2 + 0.12, w / 2 - 0.12].forEach(lx => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.74, 0.09), brushedAlum);
    leg.position.set(lx, 0.37, 0); leg.castShadow = true;
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.03, d - 0.1), brushedAlum);
    foot.position.set(lx, 0.015, 0);
    g.add(leg, foot);
    // Stage 2: Contact AO under each desk foot
    addContactAO(g, 0.22, d + 0.08, lx, 0, 0.0025, 0.62);
  });
  // Soft ambient floor shadow beneath desk span
  addContactAO(g, w + 0.18, d + 0.18, 0, 0, 0.002, 0.32);

  return g;
}

export function buildCenterDesk() {
  const centerDesk = createMarsrhinoV30(1.80, 0.80);
  centerDesk.position.set(0, 0, -0.85);
  scene.add(centerDesk);

  // Non-negotiable: PointLight shadow disabled
  const lgRearLight = new THREE.PointLight(0xa855f7, 0.75, 2.2, 1.5);
  lgRearLight.castShadow = false;

  function createLG45Ultra() {
    const root = new THREE.Group();
    const s = 0.102;
    const g = new THREE.Group(); g.scale.setScalar(s); root.add(g);

    const R = 8.0, PANEL_ARC = 9.95, PANEL_H = 4.46, CY = 3.55;
    const HALF_A = (PANEL_ARC / R) / 2;
    const curvePt = (a, off, y) => { const r = R - off; return new THREE.Vector3(r * Math.sin(a), y, R - r * Math.cos(a)); };
    const thick = (u) => 0.11 + 0.19 * Math.pow(Math.max(0, Math.cos(u * Math.PI * 0.5)), 1.35);

    const pos = [], nrm = [], uvs = [], idx = [];
    const sx = 48, sy = 10;
    const stride = sx + 1;
    const frontBase = 0;
    const pushFace = (isFront, flip) => {
      const base = pos.length / 3;
      for (let iy = 0; iy <= sy; iy++) {
        const v = iy / sy, yn = v * 2 - 1, y = CY + (v - 0.5) * PANEL_H;
        const vt = isFront ? 1 : (0.72 + 0.28 * Math.pow(Math.max(0, Math.cos(yn * Math.PI * 0.5)), 0.45));
        for (let ix = 0; ix <= sx; ix++) {
          const u = ix / sx, un = u * 2 - 1, a = un * HALF_A;
          const p = curvePt(a, isFront ? 0 : -thick(un) * vt, y);
          pos.push(p.x, p.y, p.z);
          nrm.push(isFront ? -Math.sin(a) : Math.sin(a), 0, isFront ? Math.cos(a) : -Math.cos(a));
          uvs.push(u, v);
        }
      }
      for (let iy = 0; iy < sy; iy++) {
        for (let ix = 0; ix < sx; ix++) {
          const a = base + iy * stride + ix, b = a + 1, c = a + stride, d = c + 1;
          if (!flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
        }
      }
      return base;
    };
    pushFace(true, false);
    const backBase = pushFace(false, true);

    for (let ix = 0; ix < sx; ix++) {
      const f0 = frontBase + ix, f1 = f0 + 1;
      const b0 = backBase + ix, b1 = b0 + 1;
      idx.push(f0, b0, f1, f1, b0, b1);
      const tf0 = frontBase + sy * stride + ix, tf1 = tf0 + 1;
      const tb0 = backBase + sy * stride + ix, tb1 = tb0 + 1;
      idx.push(tf0, tf1, tb0, tf1, tb1, tb0);
    }
    for (let iy = 0; iy < sy; iy++) {
      const lf0 = frontBase + iy * stride, lf1 = lf0 + stride;
      const lb0 = backBase + iy * stride, lb1 = lb0 + stride;
      idx.push(lf0, lf1, lb0, lf1, lb1, lb0);
      const rf0 = frontBase + iy * stride + sx, rf1 = rf0 + stride;
      const rb0 = backBase + iy * stride + sx, rb1 = rb0 + stride;
      idx.push(rf0, rb0, rf1, rf1, rb0, rb1);
    }

    const shellGeo = new THREE.BufferGeometry();
    shellGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    shellGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    shellGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    shellGeo.setIndex(idx); shellGeo.computeVertexNormals();
    const shellMesh = new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({ color: 0x1b1922, roughness: 0.38, metalness: 0.35 }));
    shellMesh.castShadow = true; g.add(shellMesh);

    const dPos = [], dNrm = [], dUv = [], dIdx = [];
    const inA = HALF_A - 0.085 / R, bY = CY - PANEL_H / 2 + 0.115, tY = CY + PANEL_H / 2 - 0.085;
    for (let iy = 0; iy <= 10; iy++) {
      const v = iy / 10, y = bY + v * (tY - bY);
      for (let ix = 0; ix <= 48; ix++) {
        const u = ix / 48, a = (u * 2 - 1) * inA, p = curvePt(a, 0.025, y);
        dPos.push(p.x, p.y, p.z); dNrm.push(-Math.sin(a), 0, Math.cos(a)); dUv.push(u, v);
      }
    }
    for (let iy = 0; iy < 10; iy++) {
      for (let ix = 0; ix < 48; ix++) {
        const a = iy * 49 + ix, b = a + 1, c = a + 49, d = c + 1;
        dIdx.push(a, b, c, b, d, c);
      }
    }
    const dispGeo = new THREE.BufferGeometry();
    dispGeo.setAttribute('position', new THREE.Float32BufferAttribute(dPos, 3));
    dispGeo.setAttribute('normal', new THREE.Float32BufferAttribute(dNrm, 3));
    dispGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUv, 2));
    dispGeo.setIndex(dIdx);
    const dispMesh = new THREE.Mesh(
      dispGeo,
      new THREE.MeshStandardMaterial({ map: screenTexture, emissive: 0xffffff, emissiveMap: screenTexture, emissiveIntensity: 0.72, roughness: 0.12, metalness: 0.08 })
    );
    dispMesh.userData = { action: 'cycleScreen', tip: 'LG UltraGear 45GX950A-B（點擊切換 4 種畫面）' };
    interactiveMeshes.push(dispMesh); g.add(dispMesh);

    const podShape = new THREE.Shape();
    podShape.moveTo(-1.02, -1.96); podShape.lineTo(1.02, -1.96);
    podShape.quadraticCurveTo(1.22, -1.94, 1.32, -1.72); podShape.lineTo(1.56, -0.78);
    podShape.quadraticCurveTo(1.62, -0.58, 1.56, -0.34); podShape.lineTo(1.10, 1.50);
    podShape.quadraticCurveTo(1.03, 1.72, 0.80, 1.72); podShape.lineTo(-0.80, 1.72);
    podShape.quadraticCurveTo(-1.03, 1.72, -1.10, 1.50); podShape.lineTo(-1.56, -0.34);
    podShape.quadraticCurveTo(-1.62, -0.58, -1.56, -0.78); podShape.lineTo(-1.32, -1.72);
    podShape.quadraticCurveTo(-1.22, -1.94, -1.02, -1.96);
    const podGeo = new THREE.ExtrudeGeometry(podShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.07, bevelSegments: 3 });
    const pAttr = podGeo.attributes.position;
    for (let i = 0; i < pAttr.count; i++) {
      const px = pAttr.getX(i), py = pAttr.getY(i), pz = pAttr.getZ(i);
      pAttr.setZ(i, R - R * Math.cos(px / R) - 0.46 + pz);
      pAttr.setY(i, CY + py);
    }
    podGeo.computeVertexNormals();
    g.add(new THREE.Mesh(podGeo, new THREE.MeshStandardMaterial({ color: 0x262330, roughness: 0.42, metalness: 0.34 })));

    const ledPts = [
      [-1.02, -1.94], [-1.33, -1.68], [-1.58, -0.54], [-1.09, 1.48], [-0.78, 1.71],
      [0, 1.71], [0.78, 1.71], [1.09, 1.48], [1.58, -0.54], [1.33, -1.68], [1.02, -1.94],
    ].map(([x, y]) => new THREE.Vector3(x, CY + y, R - R * Math.cos(x / R) - 0.50));
    const ledCurve = new THREE.CatmullRomCurve3(ledPts, false, 'catmullrom', 0.18);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(ledCurve, 80, 0.04, 8, false), lgLedMat));

    const rearLogo = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), new THREE.MeshBasicMaterial({ map: lgRearLogoTex, transparent: true, depthWrite: false }));
    rearLogo.rotation.y = Math.PI; rearLogo.position.set(0, CY + 1.06, -0.535); g.add(rearLogo);

    lgRearLight.position.set(0, CY, -1.4); g.add(lgRearLight);

    const standZ = -1.42, standH = CY + 0.52;
    const stShape = new THREE.Shape();
    stShape.moveTo(-0.72, 0); stShape.lineTo(0.72, 0); stShape.lineTo(0.62, standH - 0.12);
    stShape.quadraticCurveTo(0.62, standH, 0.48, standH); stShape.lineTo(-0.48, standH);
    stShape.quadraticCurveTo(-0.62, standH, -0.62, standH - 0.12); stShape.closePath();
    const hole = new THREE.Path();
    hole.absarc(-0.29, 1.02, 0.105, Math.PI / 2, Math.PI * 1.5, false);
    hole.lineTo(0.29, 0.915);
    hole.absarc(0.29, 1.02, 0.105, -Math.PI / 2, Math.PI / 2, false); hole.closePath();
    stShape.holes.push(hole);
    const stGeo = new THREE.ExtrudeGeometry(stShape, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3 });
    stGeo.translate(0, 0.065, -0.14);
    const stMesh = new THREE.Mesh(stGeo, new THREE.MeshStandardMaterial({ color: 0x22202c, roughness: 0.42, metalness: 0.35 }));
    stMesh.position.z = standZ; stMesh.castShadow = true; g.add(stMesh);

    const stText = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 2.32), new THREE.MeshStandardMaterial({ map: lgStandBackTex, roughness: 0.45, metalness: 0.28 }));
    stText.rotation.y = Math.PI; stText.position.set(0, 2.86, standZ - 0.205); g.add(stText);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.92), matteBlack);
    neck.position.set(0, CY - 0.12, -0.92); g.add(neck);

    const baseShape = new THREE.Shape();
    baseShape.moveTo(-0.88, -0.34); baseShape.lineTo(0.88, -0.34); baseShape.lineTo(1.52, 0.42);
    baseShape.lineTo(1.16, 1.56); baseShape.lineTo(-1.16, 1.56); baseShape.lineTo(-1.52, 0.42); baseShape.closePath();
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, { depth: 0.055, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.025, bevelSegments: 2 });
    baseGeo.rotateX(Math.PI / 2);
    const baseMesh = new THREE.Mesh(baseGeo, matteBlack);
    baseMesh.position.set(0, 0.072, standZ + 0.06); baseMesh.castShadow = true; g.add(baseMesh);

    return root;
  }

  const lgGroup = createLG45Ultra();
  lgGroup.position.set(0, 0.77, -1.00);
  scene.add(lgGroup);
  // Detached tabletop Contact AO persists even when monitor is replaced by custom .glb
  addContactAO(scene, 0.36, 0.24, 0, -1.12, 0.772, 0.42, 0, { isDetail: true });
  registerSlot('monitor', scene, lgGroup, 1.05);

  // Peripherals on Center Desk
  const kbWhite = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.14), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.28 }));
  kbWhite.position.set(-0.08, 0.78, -0.62);
  const kbGlow = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.004, 0.12), underglowMat);
  kbGlow.position.set(-0.08, 0.79, -0.62);
  const mouseBlk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.11), matteBlack);
  mouseBlk.position.set(0.26, 0.785, -0.62);
  const xboxRed = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.09), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 }));
  xboxRed.position.set(-0.56, 0.79, -0.62); xboxRed.rotation.y = 0.35;
  scene.add(kbWhite, kbGlow, mouseBlk, xboxRed);

  // UA Apollo X4 Gen 2
  const apolloGroup = new THREE.Group();
  apolloGroup.position.set(0.58, 0.795, -0.74);
  const apolloBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.16), brushedAlum); apolloBody.rotation.x = 0.12;
  const apolloKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.026, 24), chromeMat); apolloKnob.position.set(0.06, 0.036, 0.02);
  const apolloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.03, 0.004, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.4 })
  );
  apolloRing.rotation.x = Math.PI / 2; apolloRing.position.set(0.06, 0.028, 0.02);
  apolloBody.userData = { action: 'openMixer', tip: 'UA Apollo X4 Gen 2（點擊開啟調音台）' };
  apolloGroup.add(apolloBody, apolloKnob, apolloRing);
  addContactAO(apolloGroup, 0.28, 0.20, 0, 0, -0.022, 0.36, 0, { isDetail: true });
  scene.add(apolloGroup);
  interactiveMeshes.push(apolloBody);

  // SSL UF8 8-Fader Controller
  const uf8Group = new THREE.Group();
  uf8Group.position.set(-0.56, 0.795, -0.82);
  const uf8Body = new THREE.Mesh(
    new THREE.BoxGeometry(0.40, 0.045, 0.25),
    new THREE.MeshStandardMaterial({ map: createSslPanelTex(), roughness: 0.38, metalness: 0.42 })
  );
  uf8Body.userData = { action: 'openMixer', tip: 'SSL UF8 DAW 控制器（點擊操作電動推桿）' };
  uf8Group.add(uf8Body); interactiveMeshes.push(uf8Body);
  const uf8FaderKnobs = [];
  for (let f = 0; f < 6; f++) {
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.028), chromeMat);
    knob.position.set(-0.14 + f * 0.055, 0.03, 0.07 - state.faderLevels[f] * 0.12);
    uf8Group.add(knob); uf8FaderKnobs.push(knob);
  }
  addContactAO(uf8Group, 0.44, 0.29, 0, 0, -0.022, 0.36, 0, { isDetail: true });
  scene.add(uf8Group);
  interactiveMeshes.push(uf8Body);

  // Stage 3: SteelSeries Arctis Nova Elite Headset Stand (Serene Pine/Sage Green + Champagne Gold) + OLED Base
  const headsetStand = new THREE.Group();
  headsetStand.position.set(0.76, 0.77, -0.96);
  headsetStand.rotation.y = -0.35;
  const hsSageGreenMat = new THREE.MeshStandardMaterial({ color: 0x253b34, roughness: 0.42, metalness: 0.28 });
  const hsBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.072, 0.014, 24), matteBlack);
  hsBase.position.y = 0.007; hsBase.castShadow = true;
  const hsBaseTrim = new THREE.Mesh(new THREE.TorusGeometry(0.070, 0.003, 8, 24), champagneGoldMat);
  hsBaseTrim.rotation.x = Math.PI / 2; hsBaseTrim.position.y = 0.013;
  const hsStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.011, 0.25, 14), brushedAlum);
  hsStem.position.set(0, 0.132, -0.015);
  const hsCradle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.012, 0.046), champagneGoldMat);
  hsCradle.position.set(0, 0.256, 0.0);
  // Arctis Nova Elite Headset silhouette (Serene Green & Gold)
  const hsBand = new THREE.Mesh(new THREE.TorusGeometry(0.074, 0.011, 10, 22, Math.PI), hsSageGreenMat);
  hsBand.position.set(0, 0.188, 0);
  const hsYokeL = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.065, 0.012), champagneGoldMat);
  hsYokeL.position.set(-0.072, 0.155, 0);
  const hsYokeR = hsYokeL.clone(); hsYokeR.position.x = 0.072;
  const hsCupL = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.036, 20), hsSageGreenMat);
  hsCupL.rotation.z = Math.PI / 2; hsCupL.position.set(-0.068, 0.125, 0);
  const hsCupR = hsCupL.clone(); hsCupR.position.x = 0.068;
  const hsRingL = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0038, 8, 20), champagneGoldMat);
  hsRingL.rotation.y = Math.PI / 2; hsRingL.position.set(-0.087, 0.125, 0);
  const hsRingR = hsRingL.clone(); hsRingR.position.x = 0.087;
  // SteelSeries GameDAC Wireless OLED Base Hub beside stand
  const gameDac = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.032, 0.075), matteBlack);
  gameDac.position.set(-0.11, 0.016, 0.04);
  const dacOled = new THREE.Mesh(
    new THREE.PlaneGeometry(0.048, 0.018),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  dacOled.position.set(-0.12, 0.018, 0.078);
  headsetStand.add(hsBase, hsBaseTrim, hsStem, hsCradle, hsBand, hsYokeL, hsYokeR, hsCupL, hsCupR, hsRingL, hsRingR, gameDac, dacOled);
  headsetStand.userData = { tip: 'SteelSeries Arctis Nova Elite 無線電競耳麥 ＋ OLED 基座（靜謐綠金）' };
  headsetStand.traverse(c => { if (c.isMesh) c.userData = headsetStand.userData; });
  addContactAO(headsetStand, 0.20, 0.20, 0, 0, 0.002, 0.36, 0, { shape: 'round', isDetail: true });
  scene.add(headsetStand);
  interactiveMeshes.push(headsetStand);

  // Stage 3: Center Desk Rear Cable Management Bundles
  const centerCableGroup = new THREE.Group();
  // Monitor power + DP 2.1 cable to cable tray
  addCable(centerCableGroup, [[0, 1.05, -1.16], [0, 0.84, -1.21], [0.15, 0.68, -1.14], [0.76, 0.68, -1.10]], 0.008, cableMat);
  // SSL UF8 & Apollo X4 cables into tray
  addCable(centerCableGroup, [[-0.56, 0.79, -0.95], [-0.56, 0.72, -1.14], [0.0, 0.68, -1.14]], 0.0065, cableMat);
  addCable(centerCableGroup, [[0.58, 0.79, -0.84], [0.58, 0.72, -1.14], [0.76, 0.68, -1.10]], 0.0065, cableMat);
  // Bundled trunk down center desk right leg to floor
  addCable(centerCableGroup, [[0.76, 0.68, -1.10], [0.78, 0.35, -0.96], [0.84, 0.02, -0.92], [1.22, 0.02, -0.42]], 0.012, cableMat);
  scene.add(centerCableGroup);

  // Marsrhino Spyder Rs Chair (Fixed backrest tilt +0.12)
  const chairGroup = new THREE.Group();
  chairGroup.position.set(0, 0, 0.25);
  const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.50), matteBlack); cSeat.position.y = 0.48; cSeat.castShadow = true;
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.09), matteBlack); cBack.position.set(0, 0.88, 0.22); cBack.rotation.x = 0.12; cBack.castShadow = true;
  const cStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.44, 12), brushedAlum); cStem.position.y = 0.24;
  const cBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 5), brushedAlum); cBase.position.y = 0.04;
  chairGroup.add(cSeat, cBack, cStem, cBase);
  scene.add(chairGroup);
  // Detached round Contact AO sits cleanly atop mixing chair acoustic rug (y = 0.0038)
  addContactAO(scene, 0.82, 0.82, 0, 0.25, 0.006, 0.62, 0, { shape: 'round', polyOffset: -4, renderOrder: 2 });
  registerSlot('chair', scene, chairGroup, 1.25);

  return {
    lgRearLight,
    apolloKnob,
    uf8FaderKnobs,
    kbWhite,
    kbGlow,
    mouseBlk,
  };
}
