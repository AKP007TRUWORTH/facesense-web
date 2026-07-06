export function checkSignalQuality({ samples, facePresentRatio, avgFps }) {
  const issues = [];

  if (facePresentRatio < 0.7) {
    issues.push('Keep your face centred in the frame');
  }

  if (avgFps < 15) {
    issues.push('Low frame rate — move to better lighting');
  }

  if (samples.length > 10) {
    let motionSum = 0;
    for (let i = 1; i < samples.length; i++) {
      motionSum += Math.abs(samples[i].g - samples[i - 1].g);
    }
    const avgMotion = motionSum / (samples.length - 1);
    if (avgMotion > 12) {
      issues.push('Please stay still during the scan');
    }
  }

  if (samples.length > 0) {
    const last = samples[samples.length - 1];
    const brightness = (last.r + last.g + last.b) / 3;
    if (brightness < 40) issues.push('Too dark — move to better lighting');
    if (brightness > 235) issues.push('Too bright — reduce direct light on face');
  }

  return { ok: issues.length === 0, issues };
}
