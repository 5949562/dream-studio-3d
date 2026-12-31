import * as THREE from 'three';
import { camera, renderer, orbitControls } from '../core/engine.js';
import { ROOM_DIMS, state } from '../core/state.js';
import { colliders } from '../scene/room.js';
import { showToast } from '../ui/toast.js';

const { roomW, roomD } = ROOM_DIMS;

export function createFpsControls({ onCancelCamAnim, onSetDrawerVisible, onToggleWindow }) {
  const pressedCodes = new Set();
  const fpsVel = new THREE.Vector3();
  const _fpsForward = new THREE.Vector3();
  const _fpsRight = new THREE.Vector3();
  const _fpsMoveDir = new THREE.Vector3();

  let fpsYaw = 0;
  let fpsPitch = 0;
  let isDraggingLook = false;
  let lookPointerId = null;
  let lastMX = 0;
  let lastMY = 0;
  const playerRadius = 0.26;

  function resolvePlayerCollisions(pos) {
    pos.x = THREE.MathUtils.clamp(pos.x, -roomW / 2 + 0.36, roomW / 2 - 0.36);
    pos.z = THREE.MathUtils.clamp(pos.z, -roomD / 2 + 0.40, roomD / 2 - 0.40);

    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < colliders.length; i++) {
        const b = colliders[i];
        const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
        const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq === 0) {
          const dLeft = Math.abs(pos.x - b.minX);
          const dRight = Math.abs(b.maxX - pos.x);
          const dTop = Math.abs(pos.z - b.minZ);
          const dBot = Math.abs(b.maxZ - pos.z);
          const m = Math.min(dLeft, dRight, dTop, dBot);
          if (m === dLeft) pos.x = b.minX - playerRadius - 0.02;
          else if (m === dRight) pos.x = b.maxX + playerRadius + 0.02;
          else if (m === dTop) pos.z = b.minZ - playerRadius - 0.02;
          else pos.z = b.maxZ + playerRadius + 0.02;
        } else if (distSq < playerRadius * playerRadius) {
          const dist = Math.sqrt(distSq);
          const push = (playerRadius - dist) + 0.001;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        }
      }
    }
    pos.x = THREE.MathUtils.clamp(pos.x, -roomW / 2 + 0.36, roomW / 2 - 0.36);
    pos.z = THREE.MathUtils.clamp(pos.z, -roomD / 2 + 0.40, roomD / 2 - 0.40);
  }

  function updateWasdHud() {
    const map = [
      ['hud-KeyW', pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp')],
      ['hud-KeyS', pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown')],
      ['hud-KeyA', pressedCodes.has('KeyA')],
      ['hud-KeyD', pressedCodes.has('KeyD')],
      ['hud-Shift', pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight')],
    ];
    map.forEach(([id, act]) => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('pressed', act);
    });
  }

  function clearAllKeys() {
    pressedCodes.clear();
    fpsVel.set(0, 0, 0);
    isDraggingLook = false;
    updateWasdHud();
  }

  function resetFpsToEntrance() {
    clearAllKeys();
    camera.position.set(0.35, 1.62, 1.85);
    fpsYaw = 0;
    fpsPitch = -0.05;
    camera.rotation.set(fpsPitch, fpsYaw, 0, 'YXZ');
    showToast('↺ 已回到房間入口視角');
  }

  function setNavMode(mode) {
    clearAllKeys();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    state.navMode = mode;
    const hud = document.getElementById('fps-hud');
    const cross = document.getElementById('crosshair');

    if (mode === 'fps') {
      orbitControls.enabled = false;
      onCancelCamAnim();

      const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      fpsYaw = euler.y;
      fpsPitch = THREE.MathUtils.clamp(euler.x, -1.35, 1.35);

      if (camera.position.y > 2.6 || Math.abs(camera.position.x) > roomW / 2 || Math.abs(camera.position.z) > roomD / 2) {
        camera.position.set(0.35, 1.62, 1.85);
        fpsYaw = 0;
        fpsPitch = -0.05;
      } else {
        camera.position.y = 1.62;
        resolvePlayerCollisions(camera.position);
      }
      camera.rotation.set(fpsPitch, fpsYaw, 0, 'YXZ');

      document.querySelectorAll('.nav-mode-btn').forEach(b => {
        b.classList.add('active');
        b.textContent = b.id === 'btn-nav-mode' ? '🔄 返回 360° (F)' : '🔄 返回 360° 環視';
      });
      hud.classList.remove('hidden');
      cross.style.display = 'block';
      document.getElementById('mobile-vpad')?.classList.remove('hidden');
      onSetDrawerVisible(false);
      showToast('🚶 已進入第一人稱漫遊模式');
    } else {
      const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
      orbitControls.target.copy(camera.position).addScaledVector(forward, 2.0);
      orbitControls.enabled = true;
      orbitControls.update();

      document.querySelectorAll('.nav-mode-btn').forEach(b => {
        b.classList.remove('active');
        b.textContent = b.id === 'btn-nav-mode' ? '🚶 漫遊 (F)' : '🚶 第一人稱漫遊';
      });
      hud.classList.add('hidden');
      cross.style.display = 'none';
      document.getElementById('mobile-vpad')?.classList.add('hidden');
    }
  }

  window.addEventListener('keydown', e => {
    const el = e.target;
    const tag = el ? el.tagName : '';
    const type = el && el.type ? String(el.type).toLowerCase() : '';
    const isTextInput = tag === 'INPUT' && !['range', 'checkbox', 'radio', 'button', 'submit', 'reset', 'color'].includes(type);
    if (isTextInput || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;

    if (e.code === 'KeyF') {
      e.preventDefault();
      setNavMode(state.navMode === 'orbit' ? 'fps' : 'orbit');
      return;
    }
    if (e.code === 'KeyG') {
      e.preventDefault();
      onToggleWindow();
      return;
    }
    if (e.code === 'Escape' && state.navMode === 'fps') {
      setNavMode('orbit');
      return;
    }
    if (state.navMode === 'fps') {
      if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'].includes(e.code)) {
        e.preventDefault();
        pressedCodes.add(e.code);
        updateWasdHud();
      }
    }
  });

  window.addEventListener('keyup', e => {
    if (pressedCodes.has(e.code)) {
      pressedCodes.delete(e.code);
      updateWasdHud();
    }
  });

  window.addEventListener('blur', clearAllKeys);
  window.addEventListener('contextmenu', clearAllKeys);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearAllKeys(); });

  renderer.domElement.addEventListener('pointerdown', e => {
    if (state.navMode === 'fps' && (e.pointerType === 'touch' || e.button === 0) && lookPointerId === null) {
      isDraggingLook = true;
      lookPointerId = e.pointerId;
      lastMX = e.clientX;
      lastMY = e.clientY;
    }
  });

  window.addEventListener('pointermove', e => {
    if (state.navMode === 'fps' && isDraggingLook && e.pointerId === lookPointerId) {
      const sens = e.pointerType === 'touch' ? 0.0055 : 0.0042;
      fpsYaw -= (e.clientX - lastMX) * sens;
      fpsPitch = THREE.MathUtils.clamp(fpsPitch - (e.clientY - lastMY) * sens, -1.35, 1.35);
      lastMX = e.clientX;
      lastMY = e.clientY;
    }
  });

  const endLookDrag = e => {
    if (e.pointerId === lookPointerId) {
      isDraggingLook = false;
      lookPointerId = null;
    }
  };
  window.addEventListener('pointerup', endLookDrag);
  window.addEventListener('pointercancel', endLookDrag);

  // Mobile Virtual Touch D-Pad wiring
  document.querySelectorAll('.vpad-btn').forEach(btn => {
    const code = btn.dataset.vkey;
    const press = e => { e.preventDefault(); pressedCodes.add(code); btn.classList.add('pressed'); };
    const release = () => { pressedCodes.delete(code); btn.classList.remove('pressed'); };
    btn.addEventListener('pointerdown', press);
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointerleave', release);
    btn.addEventListener('pointercancel', release);
  });

  function updateFpsMovement(dt, elapsed) {
    const turnSpeed = 1.9;
    if (pressedCodes.has('KeyQ') || pressedCodes.has('ArrowLeft')) fpsYaw += turnSpeed * dt;
    if (pressedCodes.has('KeyE') || pressedCodes.has('ArrowRight')) fpsYaw -= turnSpeed * dt;

    _fpsForward.set(-Math.sin(fpsYaw), 0, -Math.cos(fpsYaw));
    _fpsRight.set(Math.cos(fpsYaw), 0, -Math.sin(fpsYaw));
    _fpsMoveDir.set(0, 0, 0);

    if (pressedCodes.has('KeyW') || pressedCodes.has('ArrowUp')) _fpsMoveDir.add(_fpsForward);
    if (pressedCodes.has('KeyS') || pressedCodes.has('ArrowDown')) _fpsMoveDir.sub(_fpsForward);
    if (pressedCodes.has('KeyD')) _fpsMoveDir.add(_fpsRight);
    if (pressedCodes.has('KeyA')) _fpsMoveDir.sub(_fpsRight);
    if (_fpsMoveDir.lengthSq() > 0) _fpsMoveDir.normalize();

    const isSprint = pressedCodes.has('ShiftLeft') || pressedCodes.has('ShiftRight');
    _fpsMoveDir.multiplyScalar(isSprint ? 4.2 : 2.5);
    fpsVel.lerp(_fpsMoveDir, 1 - Math.exp(-12 * dt));

    camera.position.x += fpsVel.x * dt;
    camera.position.z += fpsVel.z * dt;
    resolvePlayerCollisions(camera.position);

    const walkSpeed = Math.hypot(fpsVel.x, fpsVel.z);
    camera.position.y = 1.62 + (walkSpeed > 0.15 ? Math.sin(elapsed * 9.5) * 0.018 * Math.min(1, walkSpeed / 2.5) : 0);
    camera.rotation.set(fpsPitch, fpsYaw, 0, 'YXZ');
  }

  return {
    setNavMode,
    resetFpsToEntrance,
    clearAllKeys,
    updateFpsMovement,
    isDraggingLook: () => isDraggingLook,
  };
}
