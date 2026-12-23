// Attempt history and the in-progress session.
// Inside Claude: one private document per attempt under data/users/<id>/ in
// the artifact's database (nobody else can read it, the owner included).
// Elsewhere (make serve, someone's clone): this browser's localStorage.

const KEY_ATTEMPTS = 'ccaf.attempts.v1';
const KEY_CURRENT = 'ccaf.current.v1';

function readLocal(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}
function writeLocal(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
// Resolves with null if the promise takes longer than ms, and clears its timer either way.
function withTimeout(p, ms) {
  let timer;
  return Promise.race([p, new Promise((r) => (timer = setTimeout(() => r(null), ms)))]).finally(() => clearTimeout(timer));
}

export function createStore(onChange = () => {}) {
  let attempts = readLocal(KEY_ATTEMPTS, []);
  let cloud = null;
  let mode = 'local';
  let note = '';
  let chain = Promise.resolve();
  let currentTimer = null;
  const queue = (fn) => (chain = chain.then(fn).catch((e) => console.warn('Save failed', e)));

  async function connect() {
    const use = window.claude?.use;
    if (!use) return;
    const [db, user] = await Promise.all([withTimeout(window.claude.use('db'), 20000), withTimeout(window.claude.use('user'), 20000)]);
    const uid = await user?.id?.();
    if (!db || !uid) {
      note = 'Sign in to Claude to keep your history across devices. For now it stays in this browser.';
      onChange('status');
      return;
    }
    const base = `data/users/${uid}`;
    const col = db.doc(`${base}/profile`).collection('attempts');
    const slow = setTimeout(() => {
      note = 'Your saved history cannot be reached yet. New attempts stay in this browser until it can.';
      onChange('status');
    }, 10000);
    try {
      const snap = await col.get();
      clearTimeout(slow);
      const remote = snap.docs.map((d) => d.data()).filter(Boolean);
      const known = new Set(remote.map((a) => a.id));
      const pending = attempts.filter((a) => !known.has(a.id));
      cloud = { col, current: db.doc(`${base}/current`) };
      mode = 'cloud';
      note = '';
      attempts = [...remote, ...pending];
      // Upload attempts made in this browser, then drop the local copy only if every write succeeded.
      queue(async () => {
        for (const a of pending) await col.doc(a.id).set(a);
        writeLocal(KEY_ATTEMPTS, []);
      });
      onChange('attempts');
    } catch (e) {
      clearTimeout(slow);
      note = 'History is kept in this browser for now.';
      onChange('status');
    }
  }

  return {
    connect,
    status: () => ({ mode, note }),
    attempts: () => attempts,

    async saveAttempt(a) {
      attempts = [...attempts.filter((x) => x.id !== a.id), a];
      if (cloud) queue(() => cloud.col.doc(a.id).set(a));
      else writeLocal(KEY_ATTEMPTS, attempts);
      onChange('attempts');
    },

    async deleteAttempt(id) {
      attempts = attempts.filter((x) => x.id !== id);
      if (cloud) queue(() => cloud.col.doc(id).delete());
      else writeLocal(KEY_ATTEMPTS, attempts);
      onChange('attempts');
    },

    // The session is saved locally at once and to the cloud after a pause,
    // one write at a time.
    saveCurrent(session) {
      writeLocal(KEY_CURRENT, session);
      if (!cloud) return;
      clearTimeout(currentTimer);
      currentTimer = setTimeout(() => {
        const snapshot = JSON.parse(JSON.stringify(session));
        queue(() => cloud.current.set({ session: snapshot }));
      }, 1500);
    },

    async loadCurrent() {
      const local = readLocal(KEY_CURRENT, null);
      if (!cloud) return local;
      try {
        const snap = await withTimeout(cloud.current.get(), 8000);
        const remote = snap?.exists ? snap.data()?.session : null;
        if (!remote) return local;
        if (!local) return remote;
        return (remote.updatedAt || 0) > (local.updatedAt || 0) ? remote : local;
      } catch {
        return local;
      }
    },

    clearCurrent() {
      clearTimeout(currentTimer);
      writeLocal(KEY_CURRENT, null);
      if (cloud) queue(() => cloud.current.delete());
    },
  };
}
