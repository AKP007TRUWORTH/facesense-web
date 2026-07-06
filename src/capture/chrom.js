// CHROM rPPG — De Haan & Jeanne, "Robust Pulse Rate From Chrominance-Based rPPG", 2013
import { mean, std, detrend, welchPsd, peakHzFromPsd, prepareSignal } from './signalUtils.js';

function chromSignal(R, G, B) {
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
    // CHROM projection: chrominance difference signals
    const Xs = rn.map((r, i) => 3 * r - 2 * gn[i]);
    const Ys = rn.map((r, i) => 1.5 * r + gn[i] - 1.5 * bn[i]);
    const sXs = std(Xs), sYs = std(Ys);
    const alpha = sYs > 1e-6 ? sXs / sYs : 1;
    for (let i = 0; i < W; i++) {
      H[start + i] += Xs[i] - alpha * Ys[i];
      wSum[start + i]++;
    }
  }
  return Array.from(H).map((v, i) => wSum[i] ? v / wSum[i] : 0);
}

export function processChrom(samples) {
  const prep = prepareSignal(samples);
  if (!prep) return { restingHR: null, confidence: 'low' };
  const { fps, R, G, B } = prep;
  const signal = detrend(chromSignal(R, G, B));
  const hrPsd = welchPsd(signal, fps, 0.7, 2.5);
  const hrHz = peakHzFromPsd(hrPsd, 0.7);
  if (!hrHz) return { restingHR: null, confidence: 'low' };
  const restingHR = Math.round(hrHz * 60);
  return {
    restingHR,
    confidence: restingHR >= 42 && restingHR <= 150 ? 'good' : 'low',
  };
}
