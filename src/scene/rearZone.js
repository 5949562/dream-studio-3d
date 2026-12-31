import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { interactiveMeshes, registerSlot } from '../core/slots.js';
import {
  wdGoldTex,
  wdBlackTex,
  eaton5scFaceTex,
  dryCabLcdTex,
} from '../core/textures.js';
import {
  leatherMat,
  matteBlack,
  brushedAlum,
  chromeMat,
  foamMat,
  addContactAO,
  addCable,
  cableMat,
} from '../core/materials.js';

export function buildRearZone() {
  // 1. Rear Emperor Leather Sofa (Stage 2 Pebbled Leather PBR + Contact AO)
  const sofa = new THREE.Group();
  sofa.position.set(0.35, 0, 2.95);
  const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.42, 0.92), leatherMat);
  sBase.position.y = 0.21; sBase.castShadow = true; sBase.receiveShadow = true;
  const sBack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.22), leatherMat);
  sBack.position.set(0, 0.62, 0.36); sBack.castShadow = true;
  const sArmL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.92), leatherMat);
  sArmL.position.set(-0.98, 0.38, 0); sArmL.castShadow = true;
  const sArmR = sArmL.clone(); sArmR.position.x = 0.98;
  sofa.add(sBase, sBack, sArmL, sArmR);
  scene.add(sofa);
  // Detached Contact AO renders cleanly atop emperor listening zone rug (y = 0.0038)
  addContactAO(scene, 2.34, 1.14, 0.35, 2.95, 0.006, 0.72, 0, { polyOffset: -4, renderOrder: 2 });
  registerSlot('sofa', scene, sofa, 2.15);

  // 2. Rear-Right NAS Credenza + Synology DS1823xs+ + WD_BLACK D10 + ROG GT-BN98
  const nasCredenza = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.72, 0.56), matteBlack);
  nasCredenza.position.set(2.65, 0.36, 2.75);
  nasCredenza.castShadow = true; nasCredenza.receiveShadow = true;
  scene.add(nasCredenza);
  addContactAO(scene, 1.28, 0.72, 2.65, 2.75, 0.0025, 0.70);

  const nasGroup = new THREE.Group();
  nasGroup.position.set(2.42, 0.72, 2.75);
  const nasBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.20, 0.26), matteBlack);
  nasBody.position.y = 0.10; nasBody.castShadow = true;
  nasBody.userData = { action: 'toggleNas', tip: 'Synology DS1823xs+（點擊拉出 6 顆 WD 金標硬碟）' };
  nasGroup.add(nasBody);
  interactiveMeshes.push(nasBody);

  const wdGoldMat = new THREE.MeshStandardMaterial({ map: wdGoldTex, roughness: 0.34, metalness: 0.42 });
  const nasTrays = [];
  for (let i = 0; i < 6; i++) {
    const tray = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.145, 0.185),
      [wdGoldMat, wdGoldMat, matteBlack, matteBlack, matteBlack, chromeMat]
    );
    tray.position.set(-0.145 + i * 0.046, 0.10, -0.04);
    tray.userData = { action: 'toggleNas', tip: 'WD Gold 10TB 金標企業碟（RAID 6）' };
    nasGroup.add(tray); nasTrays.push(tray); interactiveMeshes.push(tray);
  }
  scene.add(nasGroup);
  // Detached tabletop Contact AO persists when NAS is replaced by .glb
  addContactAO(scene, 0.44, 0.32, 2.42, 2.75, 0.722, 0.38, 0, { isDetail: true });
  registerSlot('nas', scene, nasGroup, 0.40);

  const d10Mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.12, 0.048),
    [matteBlack, matteBlack, matteBlack, matteBlack, matteBlack, new THREE.MeshStandardMaterial({ map: wdBlackTex, roughness: 0.4, metalness: 0.3 })]
  );
  d10Mesh.position.set(2.74, 0.78, 2.58);
  d10Mesh.rotation.y = -0.3;
  scene.add(d10Mesh);

  const router = new THREE.Group();
  router.position.set(3.02, 0.74, 2.78);
  router.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.22), matteBlack));
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    const ant = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.18, 0.025), brushedAlum);
    ant.position.set(Math.cos(ang) * 0.11, 0.09, Math.sin(ang) * 0.11);
    ant.rotation.z = -Math.cos(ang) * 0.25;
    router.add(ant);
  }
  scene.add(router);

  // Stage 3/4: UPS #2 — 飛瑞 Eaton 5SC1500 (right-wall side of nasCredenza at x = 3.36, facing -Z)
  const ups2Group = new THREE.Group();
  ups2Group.position.set(3.36, 0, 2.75);
  const ups2Body = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.21, 0.44), matteBlack);
  ups2Body.position.y = 0.105; ups2Body.castShadow = true; ups2Body.receiveShadow = true;
  const ups2Face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.158, 0.198),
    new THREE.MeshStandardMaterial({
      map: eaton5scFaceTex,
      emissive: 0x38bdf8,
      emissiveMap: eaton5scFaceTex,
      emissiveIntensity: 0.42,
      roughness: 0.32,
      metalness: 0.35,
    })
  );
  ups2Face.rotation.y = Math.PI;
  ups2Face.position.set(0, 0.105, -0.222);
  ups2Group.add(ups2Body, ups2Face);
  ups2Group.userData = { action: 'toggleNas', tip: 'UPS #2 飛瑞 5SC1500（110V/15A — 保護 NAS、10G 路由與 OLED 螢幕）' };
  ups2Group.traverse(c => { if (c.isMesh) c.userData = ups2Group.userData; });
  addContactAO(scene, 0.29, 0.56, 3.36, 2.75, 0.0025, 0.65);
  scene.add(ups2Group);
  interactiveMeshes.push(ups2Group);

  // Stage 3: Rear NAS / Router / UPS #2 Neat Cable Routing
  addCable(scene, [[2.42, 0.78, 2.94], [2.85, 0.54, 3.06], [3.26, 0.22, 3.04], [3.36, 0.10, 2.97]], 0.008, cableMat);
  addCable(scene, [[3.02, 0.76, 2.92], [2.85, 0.68, 3.05], [2.42, 0.76, 2.94]], 0.0065, cableMat);

  // Stage 3/4: 145L Dual-Door Electronic Dry Cabinet (防潮家 D-145CA)
  // Positioned along rear-right open wall (x = 2.95, z = 4.32), facing -Z into room
  const dryCabGroup = new THREE.Group();
  dryCabGroup.position.set(2.95, 0, 4.32);
  dryCabGroup.rotation.y = Math.PI;
  const dcW = 0.42, dcH = 0.92, dcD = 0.40;
  const dcCharcoalMat = new THREE.MeshStandardMaterial({ color: 0x1b1e26, roughness: 0.44, metalness: 0.52 });
  // Steel housing
  const dcBack = new THREE.Mesh(new THREE.BoxGeometry(dcW, dcH, 0.028), dcCharcoalMat);
  dcBack.position.set(0, dcH / 2, -dcD / 2 + 0.014); dcBack.castShadow = true;
  const dcSideL = new THREE.Mesh(new THREE.BoxGeometry(0.026, dcH, dcD), dcCharcoalMat);
  dcSideL.position.set(-dcW / 2 + 0.013, dcH / 2, 0); dcSideL.castShadow = true;
  const dcSideR = dcSideL.clone(); dcSideR.position.x = dcW / 2 - 0.013;
  const dcTop = new THREE.Mesh(new THREE.BoxGeometry(dcW, 0.036, dcD), dcCharcoalMat);
  dcTop.position.set(0, dcH - 0.018, 0); dcTop.castShadow = true;
  const dcBot = new THREE.Mesh(new THREE.BoxGeometry(dcW, 0.044, dcD), dcCharcoalMat);
  dcBot.position.set(0, 0.022, 0);
  // Central horizontal mullion bar housing digital hygrometer (42% RH | 23.5°C)
  const dcMidBar = new THREE.Mesh(new THREE.BoxGeometry(dcW - 0.02, 0.056, 0.042), matteBlack);
  dcMidBar.position.set(0, dcH * 0.52, dcD / 2 - 0.014);
  const dcLcd = new THREE.Mesh(
    new THREE.PlaneGeometry(0.115, 0.044),
    new THREE.MeshStandardMaterial({ map: dryCabLcdTex, emissive: 0xffffff, emissiveMap: dryCabLcdTex, emissiveIntensity: 0.88, roughness: 0.2 })
  );
  dcLcd.position.set(0, dcH * 0.52, dcD / 2 + 0.008);
  // Interior shelves with spare tube mic flight case & electrostatic headphone silhouette
  [0.24, 0.48, 0.72].forEach((sy, idx) => {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(dcW - 0.05, 0.014, dcD - 0.07), brushedAlum);
    shelf.position.set(0, sy, -0.01);
    dryCabGroup.add(shelf);
    if (idx === 0) {
      const micCase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.22), brushedAlum);
      micCase.position.set(0, sy + 0.062, -0.015);
      dryCabGroup.add(micCase);
    } else if (idx === 2) {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.018, 0.22), foamMat);
      pad.position.set(0, sy + 0.016, -0.015);
      const hp = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.015, 8, 18, Math.PI), matteBlack);
      hp.position.set(0, sy + 0.095, -0.015);
      dryCabGroup.add(pad, hp);
    }
  });
  // Soft warm interior LED strip
  const dcLedStrip = new THREE.Mesh(
    new THREE.BoxGeometry(dcW - 0.08, 0.010, 0.016),
    new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffc878, emissiveIntensity: 1.5 })
  );
  dcLedStrip.position.set(0, dcH - 0.045, 0.12);
  // Upper & lower dual tempered-glass doors + twin silver handles
  const dcGlassMat = new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.24, roughness: 0.05, metalness: 0.1, clearcoat: 1.0, depthWrite: false });
  const dcGlassUpper = new THREE.Mesh(new THREE.PlaneGeometry(dcW - 0.05, dcH * 0.42), dcGlassMat);
  dcGlassUpper.position.set(0, dcH * 0.76, dcD / 2 - 0.004);
  const dcGlassLower = new THREE.Mesh(new THREE.PlaneGeometry(dcW - 0.05, dcH * 0.42), dcGlassMat);
  dcGlassLower.position.set(0, dcH * 0.26, dcD / 2 - 0.004);
  const dcHandleU = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.16, 0.024), chromeMat);
  dcHandleU.position.set(dcW / 2 - 0.04, dcH * 0.74, dcD / 2 + 0.012);
  const dcHandleL = dcHandleU.clone();
  dcHandleL.position.y = dcH * 0.28;
  dryCabGroup.add(dcBack, dcSideL, dcSideR, dcTop, dcBot, dcMidBar, dcLcd, dcLedStrip, dcGlassUpper, dcGlassLower, dcHandleU, dcHandleL);
  dryCabGroup.userData = { tip: '防潮家 D-145CA 145L 雙門電子防潮箱（42% RH 恆濕收納真空管麥與靜電耳機）' };
  dryCabGroup.traverse(c => { if (c.isMesh) c.userData = dryCabGroup.userData; });
  addContactAO(scene, dcW + 0.18, dcD + 0.18, 2.95, 4.32, 0.0025, 0.70);
  scene.add(dryCabGroup);
  interactiveMeshes.push(dryCabGroup);

  // 3. Back-Left Independent Soundproof Vocal Booth (Stage 3 Full Door Frame, Handle & Acoustic Partition)
  const boothGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.16,
    roughness: 0.05,
    metalness: 0.06,
    clearcoat: 1.0,
    depthWrite: false,
  });

  // Front glass wall (z = 2.15, x = -3.50 .. -1.00)
  const boothGlass = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.4, 0.04), boothGlassMat);
  boothGlass.position.set(-2.25, 1.24, 2.15);
  // Top header & bottom sill frame
  const boothHeader = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.14, 0.11), matteBlack);
  boothHeader.position.set(-2.25, 2.49, 2.15);
  const boothSill = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.05, 0.11), matteBlack);
  boothSill.position.set(-2.25, 0.025, 2.15);
  // Vertical acoustic aluminum mullions & hinged glass door frame (x = -1.85 .. -1.03)
  [-3.52, -1.90, -1.00].forEach(mx => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.52, 0.11), matteBlack);
    post.position.set(mx, 1.26, 2.15);
    post.castShadow = true;
    scene.add(post);
  });
  // Vocal booth hinged glass door inner stile + brushed-aluminum threshold + acoustic gasket line
  const vbAlumStrip = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.022, 0.125), brushedAlum);
  vbAlumStrip.position.set(-2.25, 0.015, 2.15);
  const vbDoorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.075), brushedAlum);
  vbDoorFrameTop.position.set(-1.45, 2.38, 2.15);
  const vbDoorFrameBot = vbDoorFrameTop.clone();
  vbDoorFrameBot.position.y = 0.08;
  const vbGasketL = new THREE.Mesh(new THREE.BoxGeometry(0.018, 2.28, 0.082), matteBlack);
  vbGasketL.position.set(-1.86, 1.23, 2.15);
  const vbGasketR = vbGasketL.clone();
  vbGasketR.position.x = -1.04;
  const vbHandleOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 12), chromeMat);
  vbHandleOuter.position.set(-1.76, 1.12, 2.08);
  const vbHandleInner = vbHandleOuter.clone();
  vbHandleInner.position.z = 2.22;
  const vbStandoffT = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.15), chromeMat);
  vbStandoffT.position.set(-1.76, 1.28, 2.15);
  const vbStandoffB = vbStandoffT.clone();
  vbStandoffB.position.y = 0.96;

  // Right partition wall of the vocal booth (x = -1.00, z = 2.15 .. 4.60)
  const boothSideWall = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.52, 2.45), matteBlack);
  boothSideWall.position.set(-1.00, 1.26, 3.375);
  boothSideWall.castShadow = true; boothSideWall.receiveShadow = true;
  const boothRoof = new THREE.Mesh(new THREE.BoxGeometry(2.60, 0.10, 2.50), matteBlack);
  boothRoof.position.set(-2.28, 2.58, 3.38);
  // Interior acoustic foam wall lining inside the booth
  const boothFoamBack = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.95, 0.05), foamMat);
  boothFoamBack.position.set(-2.28, 1.32, 4.54);
  const boothFoamLeft = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.95, 2.15), foamMat);
  boothFoamLeft.position.set(-3.54, 1.32, 3.38);

  // Non-negotiable: PointLight shadow disabled
  const boothLight = new THREE.PointLight(0xffb870, 1.8, 5);
  boothLight.position.set(-2.25, 2.42, 3.25);
  boothLight.castShadow = false;

  scene.add(
    boothGlass, boothHeader, boothSill, vbAlumStrip,
    vbDoorFrameTop, vbDoorFrameBot, vbGasketL, vbGasketR, vbHandleOuter, vbHandleInner, vbStandoffT, vbStandoffB,
    boothSideWall, boothRoof, boothFoamBack, boothFoamLeft, boothLight
  );

  // SONY C-800G & Neumann M 49 V Tube Microphones (AOs detached onto scene as round decals)
  [
    ['micC800G', -2.75, 3.20, 0xf8fafc],
    ['micM49V',  -1.75, 3.25, 0x94a3b8],
  ].forEach(([slotId, mx, mz, col]) => {
    const micGroup = new THREE.Group();
    micGroup.position.set(mx, 0, mz);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 1.45, 8), matteBlack);
    stand.position.y = 0.725;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.025, 16), matteBlack);
    base.position.y = 0.0125;
    const mic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.028, 0.028, 0.18, 12),
      new THREE.MeshStandardMaterial({ color: col, metalness: 0.9, roughness: 0.18 })
    );
    mic.position.y = 1.50;
    micGroup.add(base, stand, mic);
    scene.add(micGroup);
    addContactAO(scene, 0.40, 0.40, mx, mz, 0.0022, 0.56, 0, { shape: 'round' });
    registerSlot(slotId, scene, micGroup, 1.60);
  });

  return {
    nasTrays,
  };
}
