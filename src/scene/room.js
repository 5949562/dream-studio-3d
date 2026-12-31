import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { ROOM_DIMS } from '../core/state.js';
import { interactiveMeshes } from '../core/slots.js';
import { createLabelTex } from '../core/textures.js';
import {
  floorMat,
  wallMat,
  ceilMat,
  woodMat,
  foamMat,
  matteBlack,
  brushedAlum,
  chromeMat,
  baseboardMat,
  acousticRugMat,
  neonMat,
  coveMat,
  downlightLensMat,
  addContactAO,
} from '../core/materials.js';

const { roomW, roomD, roomH } = ROOM_DIMS;

// Accurate 2D AABB colliders for Zero-Stuck FPS WASD roaming
export const colliders = [
  { minX: -0.90, maxX:  0.90, minZ: -1.25, maxZ: -0.45 }, // Center Marsrhino V30 Desk
  { minX:  1.15, maxX:  1.92, minZ: -0.40, maxZ:  1.38 }, // Right Marsrhino V30 (PC Desk)
  { minX: -1.94, maxX: -1.14, minZ: -0.40, maxZ:  1.38 }, // Left Vicoustic Music Desk
  { minX: -2.42, maxX: -1.88, minZ:  0.76, maxZ:  1.34 }, // Left 19" Studio Rack (w/ Furman IT-Reference 20i)
  { minX: -0.74, maxX:  0.74, minZ: -3.82, maxZ: -3.26 }, // Front Hi-End Rack
  { minX: -1.72, maxX: -1.24, minZ: -2.80, maxZ: -2.30 }, // Genelec L
  { minX:  1.24, maxX:  1.72, minZ: -2.80, maxZ: -2.30 }, // Genelec R
  { minX: -2.64, maxX: -2.20, minZ: -2.50, maxZ: -2.00 }, // Amphion L
  { minX:  2.20, maxX:  2.64, minZ: -2.50, maxZ: -2.00 }, // Amphion R
  { minX: -0.72, maxX:  1.42, minZ:  2.48, maxZ:  3.42 }, // Rear Leather Sofa
  { minX:  2.10, maxX:  3.50, minZ:  2.46, maxZ:  3.04 }, // Rear-Right NAS Credenza + UPS #2 (5SC1500)
  { minX:  2.68, maxX:  3.22, minZ:  4.06, maxZ:  4.56 }, // Rear-Right 145L Dual-Door Dry Cabinet (D-145CA)
  { minX: -3.55, maxX: -0.98, minZ:  2.10, maxZ:  4.55 }, // Back-Left Vocal Booth
];

// Right panoramic window geometry metrics (safely avoids z = +1.60 wall light switch)
export const winZMin = -2.60;
export const winZMax = 1.10;
export const winW = winZMax - winZMin;
export const winCenterZ = (winZMin + winZMax) / 2;
export const winYMin = 0.72;
export const winYMax = 2.48;
export const winH = winYMax - winYMin;
export const winCenterY = (winYMin + winYMax) / 2;

export function buildRoom() {
  // Floor & Ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Woven Charcoal Acoustic Rugs (y = 0.0038, clear above y = 0.002 floor AO)
  const mixRug = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 1.38), acousticRugMat);
  mixRug.rotation.x = -Math.PI / 2;
  mixRug.position.set(0, 0.0038, 0.22);
  mixRug.receiveShadow = true;
  const sofaRug = new THREE.Mesh(new THREE.PlaneGeometry(2.46, 1.68), acousticRugMat);
  sofaRug.rotation.x = -Math.PI / 2;
  sofaRug.position.set(0.35, 0.0038, 2.62);
  sofaRug.receiveShadow = true;
  scene.add(mixRug, sofaRug);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(roomW, roomD), ceilMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = roomH;
  scene.add(ceiling);

  function addWall(w, h, x, y, z, ry = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    scene.add(m);
  }
  addWall(roomW, roomH, 0, roomH / 2, -roomD / 2, 0);
  addWall(roomW, roomH, 0, roomH / 2, roomD / 2, Math.PI);
  addWall(roomD, roomH, -roomW / 2, roomH / 2, 0, Math.PI / 2);

  // Right Wall (x = +3.6): 4 solid architectural wall segments framing panoramic window
  const wallThick = 0.18;
  const rWallX = roomW / 2 + wallThick / 2;

  function addRightWallSlab(lenZ, hY, posY, posZ) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(wallThick, hY, lenZ), wallMat);
    slab.position.set(rWallX, posY, posZ);
    slab.castShadow = true;
    slab.receiveShadow = true;
    scene.add(slab);
    return slab;
  }
  addRightWallSlab(winZMin - (-roomD / 2), roomH, roomH / 2, (-roomD / 2 + winZMin) / 2);
  addRightWallSlab(roomD / 2 - winZMax, roomH, roomH / 2, (winZMax + roomD / 2) / 2);
  addRightWallSlab(winW, winYMin, winYMin / 2, winCenterZ);
  addRightWallSlab(winW, roomH - winYMax, (winYMax + roomH) / 2, winCenterZ);

  // =========================================================
  // STAGE 3: ARCHITECTURAL TRIM (BASEBOARDS, RECESSED DOWNLIGHTS,
  // DOUBLE ACOUSTIC ENTRY DOOR, FIRST-REFLECTION ABSORBER PANELS)
  // =========================================================
  const bbH = 0.095;
  const bbD = 0.022;
  const addBaseboard = (w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), baseboardMat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
  };
  // Front wall baseboard
  addBaseboard(roomW, bbH, bbD, 0, bbH / 2, -roomD / 2 + bbD / 2);
  // Left wall baseboard
  addBaseboard(bbD, bbH, roomD, -roomW / 2 + bbD / 2, bbH / 2, 0);
  // Right wall baseboard
  addBaseboard(bbD, bbH, roomD, roomW / 2 - bbD / 2, bbH / 2, 0);
  // Rear wall baseboard split around the double acoustic entry door (x = 1.15 .. 2.25)
  const rearDoorX = 1.70;
  const rearDoorW = 1.06;
  const leftRearLen = (rearDoorX - rearDoorW / 2) - (-roomW / 2);
  addBaseboard(leftRearLen, bbH, bbD, -roomW / 2 + leftRearLen / 2, bbH / 2, roomD / 2 - bbD / 2);
  const rightRearLen = (roomW / 2) - (rearDoorX + rearDoorW / 2);
  addBaseboard(rightRearLen, bbH, bbD, roomW / 2 - rightRearLen / 2, bbH / 2, roomD / 2 - bbD / 2);

  // Recessed Ceiling Downlights (8 architectural cans — pure emissive lenses, zero extra lights)
  const downlightPositions = [
    [-2.4, -3.1], [2.4, -3.1],
    [-2.4, -0.5], [2.4, -0.5],
    [-2.4,  1.6], [2.4,  1.6],
    [ 0.2,  3.5], [2.4,  3.5],
  ];
  const dlRimGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.016, 20);
  const dlLensGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.012, 18);
  const dlRimInst = new THREE.InstancedMesh(dlRimGeo, matteBlack, downlightPositions.length);
  const dlLensInst = new THREE.InstancedMesh(dlLensGeo, downlightLensMat, downlightPositions.length);
  const dlDummy = new THREE.Object3D();
  downlightPositions.forEach(([dx, dz], i) => {
    dlDummy.position.set(dx, roomH - 0.008, dz);
    dlDummy.updateMatrix();
    dlRimInst.setMatrixAt(i, dlDummy.matrix);
    dlDummy.position.set(dx, roomH - 0.011, dz);
    dlDummy.updateMatrix();
    dlLensInst.setMatrixAt(i, dlDummy.matrix);
  });
  dlRimInst.instanceMatrix.needsUpdate = true;
  dlLensInst.instanceMatrix.needsUpdate = true;
  scene.add(dlRimInst, dlLensInst);

  // Double-Layer Acoustic Studio Entry Door (Rear Wall x = 1.70, z = +4.56)
  const entryDoorGroup = new THREE.Group();
  entryDoorGroup.position.set(rearDoorX, 0, roomD / 2 - 0.04);
  const doorH = 2.16;
  // Heavy steel acoustic jamb frame
  const jambTop = new THREE.Mesh(new THREE.BoxGeometry(rearDoorW + 0.14, 0.08, 0.12), matteBlack);
  jambTop.position.set(0, doorH + 0.04, 0);
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.075, doorH, 0.12), matteBlack);
  jambL.position.set(-rearDoorW / 2 - 0.035, doorH / 2, 0);
  const jambR = jambL.clone();
  jambR.position.x = rearDoorW / 2 + 0.035;
  // Acoustic double-seal threshold bar
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(rearDoorW + 0.04, 0.018, 0.13), brushedAlum);
  threshold.position.set(0, 0.009, 0);
  // Thick walnut/charcoal studio acoustic door slab
  const doorSlab = new THREE.Mesh(
    new THREE.BoxGeometry(rearDoorW - 0.02, doorH - 0.02, 0.085),
    new THREE.MeshStandardMaterial({ color: 0x241a15, roughness: 0.46, metalness: 0.14 })
  );
  doorSlab.position.set(0, doorH / 2, 0.01);
  doorSlab.castShadow = true;
  doorSlab.receiveShadow = true;
  // Recessed soundproof vertical viewing slit + acoustic perimeter gasket trim
  const doorTrim = new THREE.Mesh(new THREE.BoxGeometry(rearDoorW - 0.14, doorH - 0.18, 0.012), matteBlack);
  doorTrim.position.set(0, doorH / 2, -0.035);
  const doorWindow = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.92, 0.02),
    new THREE.MeshPhysicalMaterial({ color: 0x1a2639, roughness: 0.08, metalness: 0.25, clearcoat: 1.0 })
  );
  doorWindow.position.set(0.18, 1.38, -0.038);
  // Heavy brushed stainless acoustic compression lever handle
  const handlePlate = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.20, 0.016), chromeMat);
  handlePlate.position.set(-0.38, 1.02, -0.042);
  const handleLever = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.024, 0.024), chromeMat);
  handleLever.position.set(-0.32, 1.04, -0.072);
  // "ON AIR" Studio Tally Box above entry door
  const onAirTex = createLabelTex(256, 80, '#14080a', (ctx, w, h) => {
    ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 6; ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#ff4d4f'; ctx.font = '800 40px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ON AIR', w / 2, h / 2 + 2);
  });
  const onAirBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.11, 0.05),
    [matteBlack, matteBlack, matteBlack, matteBlack, matteBlack, new THREE.MeshStandardMaterial({ map: onAirTex, emissive: 0xff3b3b, emissiveMap: onAirTex, emissiveIntensity: 1.2 })]
  );
  onAirBox.position.set(0, doorH + 0.19, -0.03);
  entryDoorGroup.add(jambTop, jambL, jambR, threshold, doorSlab, doorTrim, doorWindow, handlePlate, handleLever, onAirBox);
  addContactAO(entryDoorGroup, rearDoorW + 0.18, 0.34, 0, -0.08, 0.0025, 0.45);
  scene.add(entryDoorGroup);

  // Side-Wall First Reflection Point Acoustic Absorber Panels (framed broadband traps)
  function addFirstReflectionPanel(x, y, z, ry, w = 0.62, h = 1.24) {
    const pg = new THREE.Group();
    pg.position.set(x, y, z);
    pg.rotation.y = ry;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.075), woodMat);
    frame.castShadow = true;
    frame.receiveShadow = true;
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.02, h - 0.02, 0.082), foamMat);
    core.position.z = 0.006;
    pg.add(frame, core);
    scene.add(pg);
  }
  // Right wall rear broadband panel (above NAS credenza, clear of open shutter pocket z = -3.98 ~ -2.66 and switch z = 1.60)
  addFirstReflectionPanel(roomW / 2 - 0.04, 1.66, 2.48, -Math.PI / 2, 0.72, 1.26);
  // Left wall first-reflection points (complementing acoustic wood slats)
  addFirstReflectionPanel(-roomW / 2 + 0.04, 1.48, -3.62, Math.PI / 2, 0.72, 1.26);

  // 3D Wooden QRD Diffuser (91 cubes merged into 1 InstancedMesh — non-negotiable)
  {
    const qrdInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 1.0), woodMat, 91);
    qrdInst.castShadow = true;
    qrdInst.receiveShadow = true;
    const qDummy = new THREE.Object3D();
    let qi = 0;
    for (let gx = -6; gx <= 6; gx++) {
      for (let gy = 0; gy < 7; gy++) {
        const depth = 0.04 + ((Math.abs(gx * 3 + gy * 5) % 5) * 0.026);
        qDummy.position.set(gx * 0.155, 1.35 + gy * 0.155, -roomD / 2 + depth / 2);
        qDummy.scale.set(1, 1, depth);
        qDummy.updateMatrix();
        qrdInst.setMatrixAt(qi++, qDummy.matrix);
      }
    }
    qrdInst.instanceMatrix.needsUpdate = true;
    scene.add(qrdInst);
  }

  [-2.25, 2.25].forEach(fx => {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.45, 0.06), foamMat);
    panel.position.set(fx, 1.85, -roomD / 2 + 0.03);
    scene.add(panel);
  });

  // Left wall acoustic slats (24 slats merged into 1 InstancedMesh — non-negotiable)
  {
    const xPos = -(roomW / 2 - 0.03);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.2, 4.4), foamMat);
    back.position.set(xPos, 1.45, -0.9);
    scene.add(back);
    const slatInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 2.1, 0.07), woodMat, 24);
    const sDummy = new THREE.Object3D();
    for (let i = 0; i < 24; i++) {
      sDummy.position.set(xPos + 0.02, 1.45, -2.95 + i * 0.18);
      sDummy.updateMatrix();
      slatInst.setMatrixAt(i, sDummy.matrix);
    }
    slatInst.instanceMatrix.needsUpdate = true;
    scene.add(slatInst);
  }

  // =========================================================
  // RIGHT PANORAMIC DOUBLE-GLAZED WINDOW & MOTORIZED ACOUSTIC SHUTTER
  // =========================================================
  const windowFrameMat = new THREE.MeshStandardMaterial({ color: 0x1d212b, roughness: 0.28, metalness: 0.82 });
  const windowSillMat = new THREE.MeshStandardMaterial({ color: 0x2a221d, roughness: 0.36, metalness: 0.18 });
  const windowGroup = new THREE.Group();
  scene.add(windowGroup);

  const wfTop = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.065, winW + 0.06), windowFrameMat);
  wfTop.position.set(rWallX, winYMax - 0.02, winCenterZ); wfTop.castShadow = true; wfTop.receiveShadow = true;
  const wfBot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, winW + 0.10), windowSillMat);
  wfBot.position.set(rWallX - 0.015, winYMin + 0.01, winCenterZ); wfBot.castShadow = true; wfBot.receiveShadow = true;
  const wfFront = new THREE.Mesh(new THREE.BoxGeometry(0.20, winH, 0.065), windowFrameMat);
  wfFront.position.set(rWallX, winCenterY, winZMin + 0.02); wfFront.castShadow = true;
  const wfRear = new THREE.Mesh(new THREE.BoxGeometry(0.20, winH, 0.065), windowFrameMat);
  wfRear.position.set(rWallX, winCenterY, winZMax - 0.02); wfRear.castShadow = true;
  windowGroup.add(wfTop, wfBot, wfFront, wfRear);

  [-1.36, -0.14].forEach(mz => {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, winH - 0.06, 0.05), windowFrameMat);
    mullion.position.set(rWallX, winCenterY, mz);
    mullion.castShadow = true; mullion.receiveShadow = true;
    windowGroup.add(mullion);
  });

  const acousticGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeeff,
    transparent: true,
    opacity: 0.16,
    roughness: 0.04,
    metalness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.92,
    ior: 1.52,
    depthWrite: false,
  });
  const innerGlassPane = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.08, winH - 0.08), acousticGlassMat);
  innerGlassPane.position.set(roomW / 2 + 0.045, winCenterY, winCenterZ);
  innerGlassPane.rotation.y = -Math.PI / 2;
  innerGlassPane.userData = { action: 'toggleWindow', tip: '右側雙層隔音景觀窗（點擊開窗 / 關窗）' };
  const outerGlassPane = new THREE.Mesh(new THREE.PlaneGeometry(winW - 0.08, winH - 0.08), acousticGlassMat);
  outerGlassPane.position.set(roomW / 2 + 0.135, winCenterY, winCenterZ);
  outerGlassPane.rotation.y = -Math.PI / 2;
  windowGroup.add(innerGlassPane, outerGlassPane);
  interactiveMeshes.push(innerGlassPane);

  const trackLen = 5.18;
  const trackCenterZ = (-4.02 + 1.16) / 2;
  const topTrack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.042, trackLen), brushedAlum);
  topTrack.position.set(roomW / 2 - 0.055, winYMax + 0.035, trackCenterZ);
  const botTrack = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.038, trackLen), brushedAlum);
  botTrack.position.set(roomW / 2 - 0.055, winYMin - 0.035, trackCenterZ);
  windowGroup.add(topTrack, botTrack);

  // Motorized 3-Leaf Telescoping Acoustic Wood-Slat Blackout Shutter
  const shutterLeaves = [];
  const leafW = 1.28, leafH = winH + 0.05;
  const closedZs = [-1.99, -0.75, 0.49];
  const openZs   = [-3.30, -3.32, -3.34];
  const leafXs   = [roomW / 2 - 0.026, roomW / 2 - 0.058, roomW / 2 - 0.090];

  for (let li = 0; li < 3; li++) {
    const leaf = new THREE.Group();
    leaf.position.set(leafXs[li], winCenterY, openZs[li]);

    const blackoutBack = new THREE.Mesh(new THREE.BoxGeometry(0.022, leafH, leafW), foamMat);
    blackoutBack.castShadow = true; blackoutBack.receiveShadow = true;
    leaf.add(blackoutBack);

    const edgeTop = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.024, leafW), brushedAlum);
    edgeTop.position.y = leafH / 2 - 0.012;
    const edgeBot = edgeTop.clone(); edgeBot.position.y = -leafH / 2 + 0.012;
    leaf.add(edgeTop, edgeBot);

    const slatsPerLeaf = 7;
    for (let si = 0; si < slatsPerLeaf; si++) {
      const sz = -leafW / 2 + 0.10 + si * ((leafW - 0.20) / (slatsPerLeaf - 1));
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.024, leafH - 0.06, 0.072), woodMat);
      slat.position.set(-0.016, 0, sz);
      slat.castShadow = true; slat.receiveShadow = true;
      leaf.add(slat);
    }

    leaf.userData = { action: 'toggleWindow', tip: '電動聲學木格柵隔音遮板（點擊開窗 / 關窗）' };
    leaf.traverse(c => { if (c.isMesh) c.userData = leaf.userData; });
    windowGroup.add(leaf);
    interactiveMeshes.push(leaf);
    shutterLeaves.push({ group: leaf, closedZ: closedZs[li], openZ: openZs[li] });
  }

  // =========================================================
  // EXTERIOR SCENIC DIORAMA (BALCONY + SKY + MOUNTAINS + 28 SKYSCRAPERS)
  // =========================================================
  const exteriorGroup = new THREE.Group();
  scene.add(exteriorGroup);

  const balconyDeck = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.12, winW + 0.8),
    new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.72, metalness: 0.15 })
  );
  balconyDeck.position.set(roomW / 2 + 0.62, 0.06, winCenterZ);
  balconyDeck.receiveShadow = true;
  const balconyRailGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.025, 0.92, winW + 0.6),
    new THREE.MeshPhysicalMaterial({ color: 0xbad6f5, transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.1, depthWrite: false })
  );
  balconyRailGlass.position.set(roomW / 2 + 1.06, 0.56, winCenterZ);
  const balconyHandrail = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, winW + 0.64), brushedAlum);
  balconyHandrail.position.set(roomW / 2 + 1.06, 1.03, winCenterZ);
  exteriorGroup.add(balconyDeck, balconyRailGlass, balconyHandrail);

  function createExteriorSkyTex(mode) {
    return createLabelTex(1024, 512, null, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      if (mode === 'day') {
        g.addColorStop(0.00, '#1c63c7');
        g.addColorStop(0.38, '#55a2e8');
        g.addColorStop(0.68, '#b5dffb');
        g.addColorStop(0.84, '#e6f3ff');
        g.addColorStop(1.00, '#a8c2d8');
      } else if (mode === 'sunset') {
        g.addColorStop(0.00, '#131838');
        g.addColorStop(0.28, '#4d2659');
        g.addColorStop(0.52, '#b8424d');
        g.addColorStop(0.72, '#f2873d');
        g.addColorStop(0.85, '#ffd478');
        g.addColorStop(1.00, '#5a3240');
      } else {
        g.addColorStop(0.00, '#02050d');
        g.addColorStop(0.45, '#071128');
        g.addColorStop(0.78, '#102145');
        g.addColorStop(1.00, '#0a1224');
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);

      if (mode === 'day') {
        const sg = ctx.createRadialGradient(w * 0.42, h * 0.25, 10, w * 0.42, h * 0.25, 175);
        sg.addColorStop(0, 'rgba(255,254,242,1)');
        sg.addColorStop(0.22, 'rgba(255,248,220,0.68)');
        sg.addColorStop(1, 'rgba(255,245,210,0)');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 16; i++) {
          const cx = (i * 93 + 60) % w, cy = 115 + (i % 4) * 44;
          const rx = 55 + (i % 5) * 26, ry = 14 + (i % 3) * 8;
          const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
          cg.addColorStop(0, 'rgba(255,255,255,0.68)');
          cg.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else if (mode === 'sunset') {
        const sg = ctx.createRadialGradient(w * 0.44, h * 0.72, 12, w * 0.44, h * 0.72, 230);
        sg.addColorStop(0, 'rgba(255,250,210,1)');
        sg.addColorStop(0.18, 'rgba(255,196,95,0.85)');
        sg.addColorStop(0.55, 'rgba(244,104,58,0.35)');
        sg.addColorStop(1, 'rgba(244,104,58,0)');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, w, h);
        for (let i = 0; i < 14; i++) {
          const cx = (i * 107 + 40) % w, cy = 155 + (i % 4) * 38;
          const rx = 75 + (i % 4) * 32, ry = 10 + (i % 3) * 5;
          const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
          cg.addColorStop(0, 'rgba(255,180,108,0.62)');
          cg.addColorStop(1, 'rgba(180,60,80,0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        let seed = 4217;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        for (let i = 0; i < 340; i++) {
          const sx = rnd() * w, sy = rnd() * h * 0.72;
          const sr = 0.6 + rnd() * 1.4;
          ctx.fillStyle = `rgba(220,236,255,${0.25 + rnd() * 0.75})`;
          ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
        }
        const mx = w * 0.44, my = h * 0.26;
        const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 120);
        mg.addColorStop(0, 'rgba(235,244,255,0.95)');
        mg.addColorStop(0.22, 'rgba(155,195,255,0.38)');
        mg.addColorStop(1, 'rgba(40,80,160,0)');
        ctx.fillStyle = mg; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#f1f6ff';
        ctx.beginPath(); ctx.arc(mx, my, 18, 0, Math.PI * 2); ctx.fill();
        const hg = ctx.createLinearGradient(0, h * 0.74, 0, h);
        hg.addColorStop(0, 'rgba(30,58,138,0)');
        hg.addColorStop(0.55, 'rgba(56,112,185,0.22)');
        hg.addColorStop(1, 'rgba(245,175,85,0.20)');
        ctx.fillStyle = hg; ctx.fillRect(0, h * 0.74, w, h * 0.26);
      }
    });
  }

  const skyTextures = {
    day:    createExteriorSkyTex('day'),
    sunset: createExteriorSkyTex('sunset'),
    night:  createExteriorSkyTex('night'),
  };
  const skyCycloramaMat = new THREE.MeshBasicMaterial({
    map: skyTextures.day,
    side: THREE.BackSide,
    fog: false,
  });
  const skyCyclorama = new THREE.Mesh(
    new THREE.CylinderGeometry(28, 28, 30, 48, 1, true, Math.PI * 0.08, Math.PI * 0.84),
    skyCycloramaMat
  );
  skyCyclorama.position.set(roomW / 2 - 2.0, 5.2, winCenterZ);
  exteriorGroup.add(skyCyclorama);

  const mtnShape = new THREE.Shape();
  mtnShape.moveTo(-24, -4);
  [[-24, 1.2], [-18, 3.6], [-13, 2.2], [-8, 5.1], [-3, 3.2], [2, 4.6], [8, 2.5], [14, 4.2], [20, 2.0], [24, 1.0]]
    .forEach(([mx, my]) => mtnShape.lineTo(mx, my));
  mtnShape.lineTo(24, -4);
  mtnShape.closePath();
  const mountainMat = new THREE.MeshBasicMaterial({ color: 0x455c78, fog: false });
  const mountainMesh = new THREE.Mesh(new THREE.ShapeGeometry(mtnShape), mountainMat);
  mountainMesh.position.set(24.5, -1.5, winCenterZ);
  mountainMesh.rotation.y = -Math.PI / 2;
  exteriorGroup.add(mountainMesh);

  function createCityFacadeTex(seedOffset) {
    return createLabelTex(256, 512, '#090d17', (ctx, w, h) => {
      let s = 1337 + seedOffset * 919;
      const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      const cols = 8, rows = 26;
      const cw = w / cols, rh = h / rows;
      for (let r = 1; r < rows - 1; r++) {
        const rowLitBias = rnd();
        for (let c = 0; c < cols; c++) {
          const p = rnd();
          if (p < 0.34 + rowLitBias * 0.25) {
            const warm = rnd();
            ctx.fillStyle = warm < 0.55 ? '#ffdf9e' : warm < 0.82 ? '#93c5fd' : '#f8fafc';
            ctx.fillRect(c * cw + 5, r * rh + 4, cw - 10, rh - 8);
          } else {
            ctx.fillStyle = '#182235';
            ctx.fillRect(c * cw + 5, r * rh + 4, cw - 10, rh - 8);
          }
        }
      }
    });
  }

  const skylineMats = [];
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c, fog: false });
  const beaconMeshes = [];
  for (let f = 0; f < 3; f++) {
    const fTex = createCityFacadeTex(f + 1);
    skylineMats.push(new THREE.MeshStandardMaterial({
      color: 0x6c86a3,
      emissive: 0xffffff,
      emissiveMap: fTex,
      emissiveIntensity: 0.06,
      roughness: 0.35,
      metalness: 0.45,
      fog: false,
    }));
  }

  let bSeed = 91827;
  const bRnd = () => { bSeed = (bSeed * 16807) % 2147483647; return (bSeed - 1) / 2147483646; };
  for (let bi = 0; bi < 28; bi++) {
    const layer = bi % 2;
    const bx = 13.5 + layer * 4.2 + bRnd() * 2.4;
    const bz = winCenterZ - 14.0 + (bi / 27) * 28.0 + (bRnd() - 0.5) * 1.1;
    const bw = 1.1 + bRnd() * 1.5;
    const bd = 1.2 + bRnd() * 1.8;
    const bh = (layer === 0 ? 5.5 : 8.5) + bRnd() * (layer === 0 ? 6.5 : 9.5);
    const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), skylineMats[bi % skylineMats.length]);
    bMesh.position.set(bx, bh / 2 - 4.5, bz);
    exteriorGroup.add(bMesh);
    if (bh > 11.5) {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.4, 6), windowFrameMat);
      spire.position.set(bx, bh - 4.5 + 0.7, bz);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), beaconMat);
      beacon.position.set(bx, bh - 4.5 + 1.45, bz);
      exteriorGroup.add(spire, beacon);
      beaconMeshes.push(beacon);
    }
  }

  // Geometric Neon Tubes + Ceiling Acoustic Baffles + Cove RGB
  const neonPts = [[-1.6, 2.55], [-1.15, 2.75], [-0.7, 2.55], [0.7, 2.55], [1.15, 2.75], [1.6, 2.55]];
  for (let i = 0; i < neonPts.length - 1; i++) {
    if (i === 2) continue;
    const p1 = new THREE.Vector3(neonPts[i][0], neonPts[i][1], -roomD / 2 + 0.07);
    const p2 = new THREE.Vector3(neonPts[i + 1][0], neonPts[i + 1][1], -roomD / 2 + 0.07);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, p1.distanceTo(p2), 10), neonMat);
    tube.position.copy(p1).lerp(p2, 0.5);
    tube.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p2.clone().sub(p1).normalize());
    scene.add(tube);
  }

  const baffleMat = new THREE.MeshStandardMaterial({ color: 0x262a34, roughness: 0.9 });
  for (let bx = -1.6; bx <= 1.6; bx += 1.6) {
    for (let bz = -2.2; bz <= 1.4; bz += 1.8) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 1.35), baffleMat);
      b.position.set(bx, roomH - 0.06, bz);
      scene.add(b);
    }
  }

  const coveF = new THREE.Mesh(new THREE.BoxGeometry(roomW - 0.6, 0.03, 0.05), coveMat);
  coveF.position.set(0, roomH - 0.03, -roomD / 2 + 0.3);
  const coveB = coveF.clone(); coveB.position.z = roomD / 2 - 0.3;
  const coveL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, roomD - 0.6), coveMat);
  coveL.position.set(-roomW / 2 + 0.3, roomH - 0.03, 0);
  const coveR = coveL.clone(); coveR.position.x = roomW / 2 - 0.3;
  scene.add(coveF, coveB, coveL, coveR);

  // Physical Wall Light Switch (preserved safely at z = +1.60)
  const switchPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.12), brushedAlum);
  switchPlate.position.set(roomW / 2 - 0.02, 1.35, 1.6);
  const switchLed = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.05, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 2.2 })
  );
  switchLed.position.set(roomW / 2 - 0.03, 1.35, 1.6);
  switchPlate.userData = switchLed.userData = { action: 'toggleRoomMode', tip: '切換 暖木錄音室 / 賽博電競 RGB' };
  scene.add(switchPlate, switchLed);
  interactiveMeshes.push(switchPlate, switchLed);

  return {
    shutterLeaves,
    skyTextures,
    skyCycloramaMat,
    mountainMat,
    skylineMats,
    beaconMat,
    beaconMeshes,
  };
}
