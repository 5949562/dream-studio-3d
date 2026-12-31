import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { interactiveMeshes, registerSlot } from '../core/slots.js';
import { createNordPanelTex, createMpcPanelTex, furmanFaceTex } from '../core/textures.js';
import {
  woodMat,
  matteBlack,
  brushedAlum,
  chromeMat,
  addContactAO,
  addCable,
  cableMat,
} from '../core/materials.js';

export function buildMusicZone() {
  // Left Wing Desk (Vicoustic Acoustic Desk)
  const leftDesk = new THREE.Group();
  leftDesk.position.set(-1.54, 0, 0.48);
  leftDesk.rotation.y = Math.PI / 2;
  const lTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.05, 0.80), woodMat);
  lTop.position.y = 0.75; lTop.castShadow = true; lTop.receiveShadow = true;
  const lLeg1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.70), matteBlack);
  lLeg1.position.set(-0.82, 0.37, 0); lLeg1.castShadow = true;
  const lLeg2 = lLeg1.clone(); lLeg2.position.x = 0.82;
  leftDesk.add(lTop, lLeg1, lLeg2);
  addContactAO(leftDesk, 0.22, 0.80, -0.82, 0, 0.0025, 0.62);
  addContactAO(leftDesk, 0.22, 0.80,  0.82, 0, 0.0025, 0.62);
  addContactAO(leftDesk, 2.00, 0.96, 0, 0, 0.002, 0.30);
  scene.add(leftDesk);

  // Nord Stage 4 88-Key Synthesizer
  const nordGroup = new THREE.Group();
  nordGroup.position.set(-1.40, 0.77, 0.62);
  nordGroup.rotation.y = Math.PI / 2;
  const nordBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.12, 0.08, 0.30),
    new THREE.MeshStandardMaterial({ map: createNordPanelTex(), roughness: 0.34, metalness: 0.22 })
  );
  nordBody.position.y = 0.04; nordBody.castShadow = true;
  const nordKeys = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.03, 0.12), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24 }));
  nordKeys.position.set(0, 0.07, 0.08);
  nordBody.userData = { action: 'openMpc', tip: 'Nord Stage 4 88鍵（點擊試彈和弦）' };
  nordGroup.add(nordBody, nordKeys);
  scene.add(nordGroup);
  // Detached tabletop Contact AO persists when Nord is replaced by .glb
  addContactAO(scene, 1.18, 0.36, -1.40, 0.62, 0.772, 0.36, Math.PI / 2, { isDetail: true });
  interactiveMeshes.push(nordBody);
  registerSlot('nord', scene, nordGroup, 1.15);

  // Stage 3: Nord Triple Pedal 2 (under Left Desk directly beneath Nord Stage 4)
  const pedalGroup = new THREE.Group();
  pedalGroup.position.set(-1.24, 0, 0.62);
  pedalGroup.rotation.y = Math.PI / 2;
  const pedalBase = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.042, 0.20), matteBlack);
  pedalBase.position.set(0, 0.021, -0.02);
  pedalBase.castShadow = true;
  const nordRedStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.274, 0.012, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
  );
  nordRedStripe.position.set(0, 0.042, -0.09);
  pedalGroup.add(pedalBase, nordRedStripe);
  // 3 Chrome Piano Pedals (Soft / Sostenuto / Sustain)
  [-0.075, 0, 0.075].forEach(px => {
    const pArm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.095), chromeMat);
    pArm.position.set(px, 0.028, 0.075);
    pArm.rotation.x = 0.16;
    pedalGroup.add(pArm);
  });
  pedalGroup.userData = { tip: 'Nord Triple Pedal 2 鋼琴三踏板（動態半踏感應）' };
  pedalGroup.traverse(c => { if (c.isMesh) c.userData = pedalGroup.userData; });
  addContactAO(scene, 0.30, 0.34, -1.24, 0.62, 0.0025, 0.58);
  scene.add(pedalGroup);
  interactiveMeshes.push(pedalGroup);
  // Routed TRS pedal cable up to rear of Nord Stage 4
  addCable(scene, [[-1.34, 0.03, 0.62], [-1.72, 0.04, 0.62], [-1.78, 0.42, 0.62], [-1.56, 0.79, 0.62]], 0.0055, cableMat);

  // AKAI MPC LIVE III
  const mpcGroup = new THREE.Group();
  mpcGroup.position.set(-1.46, 0.77, -0.18);
  mpcGroup.rotation.y = Math.PI / 2;
  const mpcBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.045, 0.24),
    new THREE.MeshStandardMaterial({ map: createMpcPanelTex(), roughness: 0.38, metalness: 0.32 })
  );
  mpcBody.position.y = 0.022;
  mpcBody.castShadow = true;
  mpcBody.userData = { action: 'openMpc', tip: 'AKAI MPC LIVE III（點擊敲擊 16 鼓墊）' };
  mpcGroup.add(mpcBody);
  interactiveMeshes.push(mpcBody);
  const mpc3DPads = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const pMat = new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0xa855f7, emissiveIntensity: 0.85 });
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.01, 0.030), pMat);
      pad.position.set(-0.13 + c * 0.040, 0.048, -0.055 + r * 0.040);
      mpcGroup.add(pad);
      mpc3DPads.push(pMat);
    }
  }
  scene.add(mpcGroup);
  addContactAO(scene, 0.42, 0.28, -1.46, -0.18, 0.772, 0.36, Math.PI / 2, { isDetail: true });
  registerSlot('mpc', scene, mpcGroup, 0.40);

  function flash3DMpcPad(idx) {
    const m = mpc3DPads[idx % 16];
    if (!m) return;
    m.emissiveIntensity = 3.6;
    setTimeout(() => { m.emissiveIntensity = 0.85; }, 120);
  }

  // HeadAmp BHSE Electrostatic Headphone Amp
  const bhseGroup = new THREE.Group();
  bhseGroup.position.set(-1.74, 0.77, 0.32);
  const bhseBody = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.32), brushedAlum);
  bhseBody.position.y = 0.045; bhseBody.castShadow = true;
  bhseGroup.add(bhseBody);
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xffb366, emissive: 0xff6b1a, emissiveIntensity: 2.8, transparent: true, opacity: 0.92 });
  [[-0.07, -0.06], [0.07, -0.06], [-0.07, 0.06], [0.07, 0.06]].forEach(([tx, tz]) => {
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.085, 14), tubeMat);
    tube.position.set(tx, 0.13, tz);
    bhseGroup.add(tube);
  });
  scene.add(bhseGroup);
  addContactAO(scene, 0.34, 0.38, -1.74, 0.32, 0.772, 0.36, 0, { isDetail: true });
  registerSlot('bhse', scene, bhseGroup, 0.32);

  // Audeze CRBN2 ×2 Electrostatic Headphones
  const crbnGroup = new THREE.Group();
  crbnGroup.position.set(-1.74, 0.77, 0.85);
  [-0.10, 0.10].forEach(hz => {
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.08), woodMat);
    stand.position.set(0, 0.12, hz); stand.castShadow = true;
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.015, 8, 18, Math.PI), matteBlack);
    band.position.set(0, 0.21, hz); band.rotation.y = Math.PI / 2;
    crbnGroup.add(stand, band);
  });
  scene.add(crbnGroup);
  addContactAO(scene, 0.14, 0.32, -1.74, 0.85, 0.772, 0.34, 0, { isDetail: true });
  registerSlot('crbn2', scene, crbnGroup, 0.28);

  // Left 19" Studio Rack (Top 2U/3U bay houses Furman IT-Reference 20i facing +X)
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-2.15, 0, 1.05);
  const rackCab = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.90, 0.56), matteBlack);
  rackCab.position.y = 0.45; rackCab.castShadow = true; rackCab.receiveShadow = true;
  rackGroup.add(rackCab);

  // Furman IT-Reference 20i Rackmount Unit (top bay ry = 0.74, facing +X into room)
  const rackFurman = new THREE.Group();
  rackFurman.position.set(0.275, 0.74, 0);
  const rfChassis = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.165, 0.48), brushedAlum);
  const rfFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.465, 0.15),
    new THREE.MeshStandardMaterial({
      map: furmanFaceTex,
      emissive: 0xffffff,
      emissiveMap: furmanFaceTex,
      emissiveIntensity: 0.45,
      roughness: 0.26,
      metalness: 0.65,
    })
  );
  rfFace.rotation.y = Math.PI / 2;
  rfFace.position.x = 0.017;
  [-0.205, 0.205].forEach(hz => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.11, 0.014), chromeMat);
    h.position.set(0.026, 0, hz);
    rackFurman.add(h);
  });
  rackFurman.add(rfChassis, rfFace);
  rackFurman.userData = { tip: 'Furman IT-Reference 20i 平衡電源處理器（110V/20A 錄音室機櫃專線）' };
  rackFurman.traverse(c => { if (c.isMesh) c.userData = rackFurman.userData; });
  rackGroup.add(rackFurman);
  interactiveMeshes.push(rackFurman);

  [0.54, 0.37, 0.20].forEach((ry, idx) => {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.13, 0.04), brushedAlum);
    unit.position.set(0.27, ry, 0);
    const led = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.02, 0.16),
      new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0x38bdf8 : 0xf59e0b,
        emissive: idx % 2 === 0 ? 0x38bdf8 : 0xf59e0b,
        emissiveIntensity: 1.8,
      })
    );
    led.position.set(0.28, ry, 0);
    rackGroup.add(unit, led);
  });
  addContactAO(scene, 0.68, 0.70, -2.15, 1.05, 0.0025, 0.68);
  scene.add(rackGroup);

  // Stage 3: Neat rear audio/power loom from Left Desk into 19" Studio Rack
  addCable(scene, [[-1.82, 0.74, 0.32], [-1.94, 0.68, 0.72], [-2.12, 0.56, 0.84]], 0.0085, cableMat);
  addCable(scene, [[-1.82, 0.74, -0.18], [-1.94, 0.58, 0.45], [-2.12, 0.42, 0.84]], 0.0085, cableMat);

  return {
    mpc3DPads,
    flash3DMpcPad,
  };
}
