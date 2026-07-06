import { VitalLens } from 'vitallens';

// overrideFpsTarget throttles server-side processing to save API credits
// (300 frames/30s scan ≈ 66 scans/month on the 20K-frame free tier)
const VL_FPS_TARGET = 10;

export function loadVitalLens() {
  return Promise.resolve(VitalLens);
}

/**
 * Start VitalLens streaming against the live camera.
 * @param {MediaStream} stream  - camera stream from getUserMedia
 * @param {HTMLVideoElement} videoElement - video element already playing the stream
 * Returns { stop } — call stop() at scan end.
 */
export async function startVitalLensStream({ stream, videoElement }) {
  const apiKey = import.meta.env.VITE_VITALLENS_API_KEY;
  if (!apiKey || apiKey === 'your_key_here') {
    throw new Error('VITE_VITALLENS_API_KEY not set');
  }

  const vl = new VitalLens({
    method: 'vitallens-2.0',
    apiKey,
    waveformMode: 'global',       // each event has full accumulated window
    // let the model use its native fps target for best HRV accuracy
  });

  // waveformMode:'global' → each event replaces the previous; keep the latest
  let lastResult = null;
  let eventCount = 0;
  vl.addEventListener('vitals', (result) => {
    lastResult = result;
    eventCount++;
    const v = result.vitals ?? {};
    const vKeys = Object.keys(v);
    console.log(`[VL] #${eventCount} | vitals: [${vKeys}] | rmssd=${v.hrv_rmssd?.value} sdnn=${v.hrv_sdnn?.value} | fps=${result.fps ?? result.est_fps}`);
  });

  // Pass the real camera stream + video element directly
  await vl.setVideoStream(stream, videoElement);
  vl.startVideoStream();

  return {
    stop: async () => {
      try { vl.stopVideoStream(); } catch { /* ignore */ }
      try { await vl.close(); }    catch { /* ignore */ }
      return lastResult;
    },
  };
}

/**
 * Parse the last VitalLensResult into our display shape.
 * result.vitals  — scalar values (HR, RR, HRV)
 * result.waveforms — time-series (ppg_waveform, respiratory_waveform)
 * result.face    — face confidence
 */
export function parseVitalLensResult(lastResult) {
  if (!lastResult) return null;

  const { vitals = {}, waveforms = {}, face = {} } = lastResult;

  const restingHR = vitals.heart_rate?.value != null ? Math.round(vitals.heart_rate.value) : null;

  const respRate = vitals.respiratory_rate?.value != null ? Math.round(vitals.respiratory_rate.value) : null;

  const ppgData = waveforms.ppg_waveform?.data ?? null;
  const hrvSdnn  = vitals.hrv_sdnn?.value  != null ? Math.round(vitals.hrv_sdnn.value)  : null;
  const hrvRmssd = vitals.hrv_rmssd?.value != null ? Math.round(vitals.hrv_rmssd.value) : null;

  const ppgConf     = waveforms.ppg_waveform?.confidence ?? [];
  const faceConf    = face.confidence ?? [];

  const avgPpgConf  = ppgConf.length  ? Math.round(ppgConf.reduce((s, v)  => s + v, 0) / ppgConf.length  * 100) : null;
  const avgFaceConf = faceConf.length ? Math.round(faceConf.reduce((s, v) => s + v, 0) / faceConf.length * 100) : null;

  const ppgWaveform = ppgData ? downsample(ppgData, 120) : null;

  return {
    restingHR,
    respRate,
    hrvSdnn,
    hrvRmssd,
    avgPpgConf,
    avgFaceConf,
    ppgWaveform,
    confidence: restingHR != null && restingHR >= 42 && restingHR <= 150 ? 'good' : 'low',
  };
}

function downsample(arr, maxPts) {
  if (arr.length <= maxPts) return arr;
  const step = arr.length / maxPts;
  return Array.from({ length: maxPts }, (_, i) => arr[Math.round(i * step)]);
}
