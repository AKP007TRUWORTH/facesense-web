// POS rPPG — Wang et al. 2017 "Algorithmic Principles of Remote PPG"
import { mean, std, detrend, welchPsd, peakHzFromPsd, prepareSignal } from './signalUtils.js';

function pos(R, G, B) {
  const n = R.length;
  const W = 32;
  const H = new Float64Array(n);
  const wSum = new Float64Array(n);
  for (let start = 0; start + W <= n; start++) {
    const rw = R.slice(start, start + W);
    const gw = G.slice(start, start + W);
    const bw = B.slice(start, start + W);
    const mR = mean(rw), mG = mean(gw), mB = mean(bw);
    if (!mR || !mG || !mB) continue;
    const rn = rw.map(v => v / mR);
    const gn = gw.map(v => v / mG);
    const bn = bw.map(v => v / mB);
    const S1 = gn.map((g, i) => g - bn[i]);
    const S2 = rn.map((r, i) => -2 * r + gn[i] + bn[i]);
    const s1 = std(S1), s2 = std(S2);
    const alpha = s2 > 1e-6 ? s1 / s2 : 1;
    for (let i = 0; i < W; i++) {
      H[start + i] += S1[i] + alpha * S2[i];
      wSum[start + i]++;
    }
  }
  return Array.from(H).map((v, i) => wSum[i] ? v / wSum[i] : 0);
}

function findPeaks(signal, minGap) {
  const peaks = [];
  for (let i = 1; i < signal.length - 1; i++) {
    if (signal[i] > signal[i - 1] && signal[i] > signal[i + 1]) {
      if (!peaks.length || i - peaks[peaks.length - 1] >= minGap) peaks.push(i);
    }
  }
  return peaks;
}

function computeIbi(peaks, fps) {
  if (peaks.length < 3) return null;
  return peaks.slice(1).map((p, i) => ((p - peaks[i]) / fps) * 1000);
}

function computeRmssd(ibi) {
  if (!ibi || ibi.length < 2) return null;
  let sumSq = 0;
  for (let i = 1; i < ibi.length; i++) sumSq += (ibi[i] - ibi[i - 1]) ** 2;
  return Math.sqrt(sumSq / (ibi.length - 1));
}

function computeSdnn(ibi) {
  if (!ibi || ibi.length < 2) return null;
  const m = ibi.reduce((s, v) => s + v, 0) / ibi.length;
  const variance = ibi.reduce((s, v) => s + (v - m) ** 2, 0) / (ibi.length - 1);
  return Math.sqrt(variance);
}

export function processRppg(samples) {
  const prep = prepareSignal(samples);
  if (!prep) return null;
  const { fps, R, G, B } = prep;
  const signal = detrend(pos(R, G, B));
  const hrPsd = welchPsd(signal, fps, 0.7, 2.5);
  const hrHz = peakHzFromPsd(hrPsd, 0.7);
  if (!hrHz) return { restingHR: null, hrvSdnn: null, hrvRmssd: null, respRate: null, stressIndex: null, confidence: 'low' };
  const restingHR = Math.round(hrHz * 60);
  const minGap = Math.round(fps * 0.4);
  const peaks = findPeaks(signal, minGap);
  const ibi = computeIbi(peaks, fps);
  const hrvRmssd = computeRmssd(ibi);
  const hrvSdnn = computeSdnn(ibi);
  // Respiratory rate from amplitude modulation of the POS pulse signal
  // (breathing modulates pulse amplitude); falls back to green channel
  const ampEnv = peaks.length >= 3
    ? peaks.map(i => Math.abs(signal[i]))
    : null;
  let respHz = null;
  if (ampEnv && ampEnv.length >= 4) {
    const peakFps = peaks.length / ((peaks[peaks.length - 1] - peaks[0]) / fps);
    const respPsd = welchPsd(detrend(ampEnv), peakFps, 0.15, 0.5);
    respHz = peakHzFromPsd(respPsd, 0.15, 1.2);
  }
  if (!respHz) {
    const respPsd = welchPsd(detrend(G), fps, 0.15, 0.4);
    respHz = peakHzFromPsd(respPsd, 0.15, 1.2);
  }
  const rawResp = respHz ? Math.round(respHz * 60) : null;
  const respRate = rawResp != null && rawResp >= 8 && rawResp <= 40 ? rawResp : null;
  let stressIndex = 50;
  if (hrvRmssd != null) stressIndex = Math.round(Math.max(0, Math.min(100, 100 - (hrvRmssd / 60) * 80)));
  return {
    restingHR,
    hrvSdnn: hrvSdnn != null ? Math.round(hrvSdnn) : null,
    hrvRmssd: hrvRmssd != null ? Math.round(hrvRmssd) : null,
    respRate,
    stressIndex,
    confidence: restingHR >= 42 && restingHR <= 150 ? 'good' : 'low',
  };
}
