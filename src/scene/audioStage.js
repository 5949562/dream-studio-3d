import * as THREE from 'three';
import { scene } from '../core/engine.js';
import { registerSlot, registerPairedSlot } from '../core/slots.js';
import { furmanFaceTex } from '../core/textures.js';
import {
  matteBlack,
  brushedAlum,
  chromeMat,
  champagneGoldMat,
  woodMat,
  blackGraniteMat,
  audiophileCableMat,
  addContactAO,
  addCable,
} from '../core/materials.js';

// Stage 3: Polished Black Granite Speaker Isolation Plinth with Brass Spikes, Bevel Trim & Contact AO
function createGranitePlinth(w, d, h = 0.045, x, z, rotY = 0, aoShape = 'rect') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  // 4 machined champagne-gold floor isolation cones
  const footGeo = new THREE.CylinderGeometry(0.014, 0.006, 0.014, 12);
  [[-w / 2 + 0.05, -d / 2 + 0.05], [w / 2 - 0.05, -d / 2 + 0.05], [-w / 2 + 0.05, d / 2 - 0.05], [w / 2 - 0.05, d / 2 - 0.05]].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(footGeo, champagneGoldMat);
    foot.position.set(fx, 0.007, fz);
    g.add(foot);
  });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h - 0.016, d), blackGraniteMat);
  slab.position.y = 0.012 + (h - 0.016) / 2;
  slab.castShadow = true;
  slab.receiveShadow = true;
  // Subtle chamfered top bevel plate
  const bevel = new THREE.Mesh(new THREE.BoxGeometry(w - 0.014, 0.005, d - 0.014), blackGraniteMat);
  bevel.position.y = h - 0.0025;
  bevel.receiveShadow = true;
  g.add(slab, bevel);
  addContactAO(g, w + 0.14, d + 0.14, 0, 0, 0.0025, 0.72, 0, { shape: aoShape });
  scene.add(g);
  return h;
}

export function buildAudioStage() {
  const speakerOrigins = [];

  // 1. Genelec 8361A + W371A Pair (seated atop Black Granite Plinths)
  const genelecEntries = [];
  [-1, 1].forEach(side => {
    const px = side * 1.48;
    const pz = -2.55;
    const ry = -side * 0.56;
    const plinthH = createGranitePlinth(0.48, 0.50, 0.045, px, pz, ry);

    const spk = new THREE.Group();
    spk.position.set(px, plinthH, pz);
    spk.rotation.y = ry;
    const w371 = new THREE.Mesh(new THREE.BoxGeometry(0.40, 1.10, 0.42), matteBlack);
    w371.position.y = 0.55; w371.castShadow = true; w371.receiveShadow = true;
    const g8361 = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.34), brushedAlum);
    g8361.position.y = 1.40; g8361.castShadow = true; g8361.receiveShadow = true;
    const coax = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 24), matteBlack);
    coax.rotation.x = Math.PI / 2; coax.position.set(0, 1.42, 0.17);
    const coaxInner = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.024, 18), chromeMat);
    coaxInner.rotation.x = Math.PI / 2; coaxInner.position.set(0, 1.42, 0.172);
    spk.add(w371, g8361, coax, coaxInner);
    scene.add(spk);
    genelecEntries.push({ parent: scene, defaultGroup: spk, side });
    speakerOrigins.push({ pos: new THREE.Vector3(px, 1.38 + plinthH, pz), color: 0x38bdf8 });
  });
  registerPairedSlot('genelecPair', genelecEntries, 1.68);

  // 2. Amphion Krypton3X Pair (seated atop Black Granite Plinths)
  const amphionEntries = [];
  [-1, 1].forEach(side => {
    const px = side * 2.42;
    const pz = -2.25;
    const ry = -side * 0.50;
    const plinthH = createGranitePlinth(0.36, 0.54, 0.045, px, pz, ry);

    const amp = new THREE.Group();
    amp.position.set(px, plinthH, pz);
    amp.rotation.y = ry;
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.38, 0.45), matteBlack);
    tower.position.y = 0.69; tower.castShadow = true; tower.receiveShadow = true;
    const cone1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.02, 20), chromeMat);
    cone1.rotation.x = Math.PI / 2; cone1.position.set(0, 1.15, 0.23);
    const cone2 = cone1.clone(); cone2.position.y = 0.90;
    amp.add(tower, cone1, cone2);
    scene.add(amp);
    amphionEntries.push({ parent: scene, defaultGroup: amp, side });
    speakerOrigins.push({ pos: new THREE.Vector3(px, 1.12 + plinthH, pz), color: 0xa855f7 });
  });
  registerPairedSlot('amphionPair', amphionEntries, 1.38);

  // 3. Front Hi-End Rack (Open 2-Tier Audiophile Architecture + Stage 3 Furman IT-Reference 20i)
  const hiendRack = new THREE.Group();
  hiendRack.position.set(0, 0, -3.55);

  // Lower plinth shelf + Upper walnut shelf + 4 machined aluminum legs (keeps exact y = 0.68 top plane!)
  const botShelf = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.055, 0.54), woodMat);
  botShelf.position.y = 0.10; botShelf.castShadow = true; botShelf.receiveShadow = true;
  const midShelf = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.045, 0.52), woodMat);
  midShelf.position.y = 0.39; midShelf.castShadow = true; midShelf.receiveShadow = true;
  const topShelf = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.055, 0.54), woodMat);
  topShelf.position.y = 0.6525; topShelf.castShadow = true; topShelf.receiveShadow = true;
  hiendRack.add(botShelf, midShelf, topShelf);

  [[-0.68, -0.23], [0.68, -0.23], [-0.68, 0.23], [0.68, 0.23], [-0.24, -0.23], [0.24, -0.23]].forEach(([lx, lz]) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.64, 14), brushedAlum);
    col.position.set(lx, 0.33, lz); col.castShadow = true;
    hiendRack.add(col);
  });
  addContactAO(hiendRack, 1.64, 0.72, 0, 0, 0.0025, 0.72);

  // Stage 3: Furman IT-Reference 20i Symmetrical Power Conditioner (Lower Rack Bay)
  const furmanGroup = new THREE.Group();
  furmanGroup.position.set(0, 0.13, 0.02);
  const furmanChassis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.175, 0.42), matteBlack);
  furmanChassis.position.y = 0.0875; furmanChassis.castShadow = true;
  const furmanFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.452, 0.165),
    new THREE.MeshStandardMaterial({
      map: furmanFaceTex,
      emissive: 0xffffff,
      emissiveMap: furmanFaceTex,
      emissiveIntensity: 0.42,
      roughness: 0.26,
      metalness: 0.65,
    })
  );
  furmanFace.position.set(0, 0.0875, 0.212);
  // Twin CNC rack handles
  [-0.20, 0.20].forEach(hx => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.11, 0.032), chromeMat);
    handle.position.set(hx, 0.0875, 0.224);
    furmanGroup.add(handle);
  });
  furmanGroup.add(furmanChassis, furmanFace);
  hiendRack.add(furmanGroup);

  // Top-shelf Hi-End slots (exact y = 0.68 preserved; AOs detached onto hiendRack)
  const diabloGroup = new THREE.Group(); diabloGroup.position.set(0, 0.68, 0);
  const diablo = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.24, 0.46), matteBlack);
  diablo.position.y = 0.12; diablo.castShadow = true;
  diabloGroup.add(diablo);

  const nadacGroup = new THREE.Group(); nadacGroup.position.set(-0.48, 0.68, 0);
  const nadac = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.38), chromeMat);
  nadac.position.y = 0.06; nadac.castShadow = true;
  nadacGroup.add(nadac);

  const p20Group = new THREE.Group(); p20Group.position.set(0.48, 0.68, 0);
  const p20 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.20, 0.42), brushedAlum);
  p20.position.y = 0.10; p20.castShadow = true;
  p20Group.add(p20);

  hiendRack.add(diabloGroup, nadacGroup, p20Group);
  addContactAO(hiendRack, 0.54, 0.50,  0,    0, 0.682, 0.40, 0, { isDetail: true });
  addContactAO(hiendRack, 0.46, 0.42, -0.48, 0, 0.682, 0.36, 0, { isDetail: true });
  addContactAO(hiendRack, 0.48, 0.46,  0.48, 0, 0.682, 0.38, 0, { isDetail: true });
  scene.add(hiendRack);
  registerSlot('diablo', hiendRack, diabloGroup, 0.52);
  registerSlot('nadac', hiendRack, nadacGroup, 0.44);
  registerSlot('p20', hiendRack, p20Group, 0.46);

  // 4. PSI Audio AVAA C214 Active Bass Traps (seated atop Black Granite Plinths)
  const avaaEntries = [];
  [-1, 1].forEach(side => {
    const px = side * 3.2;
    const pz = -4.15;
    const ry = -side * 0.65;
    const plinthH = createGranitePlinth(0.42, 0.42, 0.045, px, pz, ry, 'round');

    const avaaGroup = new THREE.Group();
    avaaGroup.position.set(px, plinthH, pz);
    avaaGroup.rotation.y = ry;
    const avaa = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.68, 18), brushedAlum);
    avaa.position.y = 0.34; avaa.castShadow = true; avaa.receiveShadow = true;
    avaaGroup.add(avaa);
    scene.add(avaaGroup);
    avaaEntries.push({ parent: scene, defaultGroup: avaaGroup, side });
  });
  registerPairedSlot('avaaPair', avaaEntries, 0.68);

  // Stage 3: Braided Audiophile Speaker & Dedicated Power Line Cabling behind Front Stage
  [-1, 1].forEach(side => {
    // Diablo 333 -> Amphion Krypton3X thick speaker cable
    addCable(scene, [
      [side * 0.18, 0.74, -3.78],
      [side * 0.45, 0.03, -3.86],
      [side * 1.45, 0.02, -3.65],
      [side * 2.38, 0.02, -2.52],
    ], 0.011, audiophileCableMat);
    // Furman IT-Reference 20i -> Genelec W371A symmetrical power + AES/EBU cable
    addCable(scene, [
      [side * 0.16, 0.22, -3.76],
      [side * 0.72, 0.025, -3.72],
      [side * 1.44, 0.025, -2.84],
    ], 0.009, audiophileCableMat);
  });

  // Acoustic Wave Arcs
  const waveGroup = new THREE.Group();
  waveGroup.visible = false;
  const waveArcs = [];
  const sweetSpot = new THREE.Vector3(0, 1.15, 0.15);
  speakerOrigins.forEach(src => {
    const dir = sweetSpot.clone().sub(src.pos).normalize();
    for (let w = 0; w < 4; w++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.25, 0.012, 8, 32, Math.PI * 0.85),
        new THREE.MeshBasicMaterial({ color: src.color, transparent: true, opacity: 0.75 })
      );
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
      waveGroup.add(ring);
      waveArcs.push({ ring, origin: src.pos, dir, phase: w * 0.25 });
    }
  });
  scene.add(waveGroup);

  return {
    waveGroup,
    waveArcs,
  };
}
