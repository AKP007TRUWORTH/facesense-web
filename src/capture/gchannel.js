// G-channel baseline — simplest possible rPPG: just the green channel
import { detrend, welchPsd, peakHzFromPsd, prepareSignal } from './signalUtils.js';

export function processGChannel(samples) {
  const prep = prepareSignal(samples);
  if (!prep) return { restingHR: null, confidence: 'low' };
  const { fps, G } = prep;
  const signal = detrend(G);
  const hrPsd = welchPsd(signal, fps, 0.7, 2.5);
  const hrHz = peakHzFromPsd(hrPsd, 0.7);
  if (!hrHz) return { restingHR: null, confidence: 'low' };
  const restingHR = Math.round(hrHz * 60);
  return {
    restingHR,
    confidence: restingHR >= 42 && restingHR <= 150 ? 'good' : 'low',
  };
}
