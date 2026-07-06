// Bridge for heartbeat-js (prouast/heartbeat-js)
// Loads from CDN, shares camera stream, reports HR

const HEADTRACKR_CDN = 'https://cdn.jsdelivr.net/gh/auduno/headtrackr@master/headtrackr.min.js';
const HEARTBEAT_CDN = 'https://cdn.jsdelivr.net/gh/prouast/heartbeat-js@master/heartbeat.js';

function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

export async function loadHeartbeatJs() {
  await loadScript(HEADTRACKR_CDN);
  await loadScript(HEARTBEAT_CDN);
  if (!window.Heartbeat) throw new Error('Heartbeat class not found after load');
}

export function startHeartbeatJs({ videoEl, canvasEl, onHeartRate }) {
  if (!window.Heartbeat) throw new Error('heartbeat-js not loaded');

  let latestBpm = null;

  // heartbeat-js API: new Heartbeat(config) where config has video, canvas, and callbacks
  const hb = new window.Heartbeat({
    video: videoEl,
    canvas: canvasEl,
    onBeat: (bpm) => {
      latestBpm = Math.round(bpm);
      onHeartRate(latestBpm);
    },
  });

  // Try alternate API styles in case the above doesn't match
  try {
    if (typeof hb.start === 'function') hb.start();
    else if (typeof hb.init === 'function') hb.init();
  } catch (e) {
    console.warn('heartbeat-js start error:', e);
  }

  return {
    stop: () => {
      try { if (typeof hb.stop === 'function') hb.stop(); } catch {}
    },
    getHR: () => latestBpm,
  };
}
