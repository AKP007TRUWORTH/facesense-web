export function mean(arr) {
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

export function std(arr) {
  const m = mean(arr);
  return Math.sqrt(arr.reduce((s, v) => s + (v - m) ** 2, 0) / arr.length);
}

export function detrend(signal) {
  const n = signal.length;
  const xBar = (n - 1) / 2;
  const yBar = mean(signal);
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (i - xBar) * (signal[i] - yBar);
    den += (i - xBar) ** 2;
  }
  const slope = den ? num / den : 0;
  return signal.map((v, i) => v - (slope * i + (yBar - slope * xBar)));
}

export function removeMotionArtifacts(samples, threshold = 8) {
  if (samples.length < 3) return samples;
  const out = [samples[0]];
  for (let i = 1; i < samples.length; i++) {
    const delta = Math.abs(samples[i].g - out[out.length - 1].g);
    if (delta < threshold) {
      out.push(samples[i]);
    } else {
      out.push({ ...out[out.length - 1], t: samples[i].t });
    }
  }
  return out;
}

export function hannWindow(n) {
  return Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)));
}

// Welch's PSD: overlapping Hann-windowed segments averaged
export function welchPsd(signal, fps, minHz, maxHz) {
  const n = signal.length;
  const W = Math.max(Math.round(fps * 2), Math.min(n, Math.round(fps * 8)));
  if (W > n) return null;
  const step = Math.max(1, Math.round(W * 0.25));
  const hann = hannWindow(W);
  const kMin = Math.max(1, Math.floor(minHz * W / fps));
  const kMax = Math.min(Math.floor(W / 2), Math.ceil(maxHz * W / fps));
  const numBins = kMax - kMin + 1;
  if (numBins < 2) return null;
  const psd = new Float64Array(numBins).fill(0);
  let windowCount = 0;
  for (let start = 0; start + W <= n; start += step) {
    const windowed = signal.slice(start, start + W).map((v, i) => v * hann[i]);
    for (let ki = 0; ki < numBins; ki++) {
      const k = kMin + ki;
      let re = 0, im = 0;
      for (let t = 0; t < W; t++) {
        const phase = 2 * Math.PI * k * t / W;
        re += windowed[t] * Math.cos(phase);
        im -= windowed[t] * Math.sin(phase);
      }
      psd[ki] += re * re + im * im;
    }
    windowCount++;
  }
  if (!windowCount) return null;
  for (let ki = 0; ki < numBins; ki++) psd[ki] /= windowCount;
  return { psd, kMin, freqRes: fps / W };
}

// Find peak Hz with SNR gate and harmonic rejection
// snrThreshold: min ratio of peak power to mean power (default 2.0 for PPG; use ~1.3 for weak resp signal)
export function peakHzFromPsd(psdResult, minHz, snrThreshold = 2.0) {
  if (!psdResult) return null;
  const { psd, kMin, freqRes } = psdResult;
  let maxPow = -1, peakKi = 0;
  for (let ki = 0; ki < psd.length; ki++) {
    if (psd[ki] > maxPow) { maxPow = psd[ki]; peakKi = ki; }
  }
  const avgPow = psd.reduce((s, v) => s + v, 0) / psd.length;
  if (maxPow < avgPow * snrThreshold) return null;
  const peakHz = (kMin + peakKi) * freqRes;
  if (peakHz > minHz * 1.4) {
    const halfHz = peakHz / 2;
    if (halfHz >= minHz) {
      const halfKi = Math.round(halfHz / freqRes) - kMin;
      if (halfKi >= 0 && halfKi < psd.length && psd[halfKi] > maxPow * 0.15) {
        return halfHz;
      }
    }
  }
  return peakHz;
}

export function prepareSignal(samples) {
  if (!samples || samples.length < 150) return null;
  const T = samples.map(s => s.t);
  const durationSec = (T[T.length - 1] - T[0]) / 1000;
  if (durationSec < 5) return null;
  const fps = samples.length / durationSec;
  const cleaned = removeMotionArtifacts(samples);
  return {
    fps,
    R: cleaned.map(s => s.r),
    G: cleaned.map(s => s.g),
    B: cleaned.map(s => s.b),
  };
}
