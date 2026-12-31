// Non-negotiable IndexedDB schema preservation (v2.9 compatibility)
export const GLB_DB_NAME = 'DreamStudio3D_GLB_DB';
export const GLB_DB_VER = 1;
export const GLB_STORE = 'slots';

let _glbDbPromise = null;

export function openGlbDB() {
  if (_glbDbPromise) return _glbDbPromise;
  _glbDbPromise = new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(GLB_DB_NAME, GLB_DB_VER);
    req.onupgradeneeded = e => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(GLB_STORE)) {
        db.createObjectStore(GLB_STORE, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return _glbDbPromise;
}

export async function idbPutSlotRecord(record) {
  const db = await openGlbDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(GLB_STORE, 'readwrite');
    tx.objectStore(GLB_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbUpdateSlotParams(slot) {
  if (!slot || slot.customGroups.length === 0 || slot.source !== 'idb') return;
  try {
    const db = await openGlbDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(GLB_STORE, 'readwrite');
      const store = tx.objectStore(GLB_STORE);
      const getReq = store.get(slot.id);
      getReq.onsuccess = () => {
        const rec = getReq.result;
        if (rec) {
          rec.params = {
            scale: slot.scale,
            rotY: slot.rotY,
            posX: slot.posX,
            posY: slot.posY,
            posZ: slot.posZ,
            brightness: slot.brightness,
            roughnessOffset: slot.roughnessOffset,
          };
          rec.updatedAt = Date.now();
          store.put(rec);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB param sync skipped:', err);
  }
}

export async function idbDeleteSlot(slotId) {
  try {
    const db = await openGlbDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(GLB_STORE, 'readwrite');
      tx.objectStore(GLB_STORE).delete(slotId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB delete skipped:', err);
  }
}

export async function idbClearAll() {
  try {
    const db = await openGlbDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(GLB_STORE, 'readwrite');
      tx.objectStore(GLB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('IndexedDB clear skipped:', err);
  }
}

export async function idbGetAllSlots() {
  try {
    const db = await openGlbDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(GLB_STORE, 'readonly');
      const req = tx.objectStore(GLB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB read skipped:', err);
    return [];
  }
}

const _paramSaveTimers = new Map();
export function scheduleSaveSlotParams(slot) {
  if (!slot || !slot.id) return;
  const prev = _paramSaveTimers.get(slot.id);
  if (prev) clearTimeout(prev);
  const timer = setTimeout(() => {
    _paramSaveTimers.delete(slot.id);
    idbUpdateSlotParams(slot);
  }, 260);
  _paramSaveTimers.set(slot.id, timer);
}
