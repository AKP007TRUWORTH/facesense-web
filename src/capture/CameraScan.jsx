import { useEffect, useRef, useState, useCallback } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { processRppg } from './rppg.js';
import { processChrom } from './chrom.js';
import { processGChannel } from './gchannel.js';
import { checkSignalQuality } from './signalQuality.js';
import { loadVitalLens, startVitalLensStream, parseVitalLensResult } from './vitallensClient.js';

const SCAN_DURATION_S = 60;
const CANVAS_W = 320;
const CANVAS_H = 240;
const LIVE_UPDATE_EVERY = 45;   // frames — run partial rPPG ~every 1.5s
const MIN_SAMPLES_FOR_LIVE = 120; // ~4s of data before showing any readings
const MEDIAPIPE_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

function extractRoiRgb(ctx, landmarks, cw, ch) {
  let minX = cw, maxX = 0, minY = ch, maxY = 0;
  for (const lm of landmarks) {
    const x = lm.x * cw, y = lm.y * ch;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  const fw = maxX - minX;
  const fh = maxY - minY;

  function sampleRect(rx, ry, rw, rh) {
    const x = Math.round(Math.max(0, minX + fw * rx));
    const y = Math.round(Math.max(0, minY + fh * ry));
    const w = Math.round(Math.min(rw * fw, cw - x - 1));
    const h = Math.round(Math.min(rh * fh, ch - y - 1));
    if (w < 2 || h < 2) return null;
    return ctx.getImageData(x, y, w, h);
  }

  const regions = [
    sampleRect(0.25, 0.05, 0.50, 0.18),
    sampleRect(0.05, 0.40, 0.25, 0.22),
    sampleRect(0.70, 0.40, 0.25, 0.22),
  ].filter(Boolean);

  if (!regions.length) return null;

  let rSum = 0, gSum = 0, bSum = 0, count = 0;
  for (const region of regions) {
    const d = region.data;
    for (let i = 0; i < d.length; i += 4) {
      rSum += d[i]; gSum += d[i + 1]; bSum += d[i + 2]; count++;
    }
  }
  return count ? { r: rSum / count, g: gSum / count, b: bSum / count } : null;
}

function LiveVitalChip({ label, value, unit, icon, measuring }) {
  return (
    <div className={`live-vital-chip${measuring ? ' measuring' : ''}`}>
      <span className="live-vital-icon">{icon}</span>
      <span className="live-vital-value">
        {measuring ? '—' : value != null ? value : '—'}
        {!measuring && value != null && <span className="live-vital-unit"> {unit}</span>}
      </span>
      <span className="live-vital-label">{label}</span>
    </div>
  );
}

export default function CameraScan({ onComplete, onSkip }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const landmarkerRef = useRef(null);
  const samplesRef = useRef([]);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const startTimeRef = useRef(null);
  const faceFramesRef = useRef(0);
  const totalFramesRef = useRef(0);
  const vlStreamRef = useRef(null); // { stop } handle for VitalLens streaming

  const [status, setStatus] = useState('init');
  const [countdown, setCountdown] = useState(SCAN_DURATION_S);
  const [qualityIssues, setQualityIssues] = useState([]);
  const [loadingMsg, setLoadingMsg] = useState('Loading face detection model…');
  const [liveVitals, setLiveVitals] = useState(null); // partial rPPG results during scan

  function stopCamera() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
  }

  useEffect(() => () => stopCamera(), []);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_CDN);
        if (cancelled) return;

        try {
          landmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
          });
        } catch {
          landmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'CPU' },
            runningMode: 'VIDEO',
            numFaces: 1,
          });
        }
        if (cancelled) return;

        setLoadingMsg('Starting camera…');
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }

        streamRef.current = stream;
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;

        await new Promise((res, rej) => {
          if (!videoRef.current) return rej(new Error('unmounted'));
          if (videoRef.current.readyState >= 2) return res();
          videoRef.current.onloadeddata = res;
          videoRef.current.onerror = rej;
        });
        if (cancelled || !videoRef.current) return;

        await videoRef.current.play();

        // Pre-load VitalLens module so it's ready when scan starts
        loadVitalLens().catch(e => console.warn('VitalLens preload failed (non-fatal):', e));

        if (!cancelled) setStatus('ready');
      } catch (err) {
        console.error('FaceSense init error:', err);
        if (!cancelled) setStatus('error');
      }
    }

    init();
    return () => { cancelled = true; stopCamera(); };
  }, []);

  const startScan = useCallback(async () => {
    samplesRef.current = [];
    faceFramesRef.current = 0;
    totalFramesRef.current = 0;
    vlStreamRef.current = null;
    startTimeRef.current = performance.now();
    setStatus('scanning');
    setCountdown(SCAN_DURATION_S);
    setLiveVitals(null);

    // Start VitalLens streaming on the live camera stream + video element
    startVitalLensStream({ stream: streamRef.current, videoElement: videoRef.current })
      .then(handle => { vlStreamRef.current = handle; })
      .catch(e => console.warn('VitalLens stream init failed:', e));

    function loop() {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) return;

      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, CANVAS_W, CANVAS_H);

      totalFramesRef.current++;
      const now = performance.now();
      const elapsedSec = (now - startTimeRef.current) / 1000;
      setCountdown(Math.max(0, Math.ceil(SCAN_DURATION_S - elapsedSec)));

      try {
        const result = landmarkerRef.current.detectForVideo(video, now);
        if (result.faceLandmarks?.length) {
          faceFramesRef.current++;
          const rgb = extractRoiRgb(ctx, result.faceLandmarks[0], CANVAS_W, CANVAS_H);
          if (rgb) samplesRef.current.push({ ...rgb, t: now });
        }
      } catch { /* skip frame */ }

      const frameCount = totalFramesRef.current;

      // Quality gate every ~1s
      if (frameCount % 30 === 0 && elapsedSec > 0) {
        const fps = frameCount / elapsedSec;
        const faceRatio = faceFramesRef.current / frameCount;
        const q = checkSignalQuality({ samples: samplesRef.current, facePresentRatio: faceRatio, avgFps: fps });
        setQualityIssues(q.issues);
      }

      // Live rPPG update every LIVE_UPDATE_EVERY frames once we have enough data
      if (frameCount % LIVE_UPDATE_EVERY === 0 && samplesRef.current.length >= MIN_SAMPLES_FOR_LIVE) {
        const partial = processRppg(samplesRef.current);
        if (partial?.restingHR) {
          setLiveVitals(prev => {
            if (!prev?.restingHR) return partial;
            return {
              ...partial,
              restingHR: Math.round(0.35 * partial.restingHR + 0.65 * prev.restingHR),
            };
          });
        }
      }

      if (elapsedSec < SCAN_DURATION_S) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        finishScan();
      }
    }

    rafRef.current = requestAnimationFrame(loop);
  }, []);

  function finishScan() {
    stopCamera();
    setStatus('processing');
    setQualityIssues([]);

    // Run local algorithms immediately
    const posResult = processRppg(samplesRef.current);
    const chromResult = processChrom(samplesRef.current);
    const gchResult = processGChannel(samplesRef.current);

    const localResults = {
      pos: posResult ?? { restingHR: null, hrvRmssd: null, respRate: null, stressIndex: null, confidence: 'low' },
      chrom: chromResult,
      gchannel: gchResult,
      vitallens: null, // will be set after API call
    };

    // Stop VitalLens stream and derive vitals from accumulated waveforms
    const vlHandle = vlStreamRef.current;
    if (vlHandle) {
      vlHandle.stop()
        .then(waveformData => {
          localResults.vitallens = parseVitalLensResult(waveformData);
        })
        .catch(e => {
          console.warn('VitalLens stop error:', e.message);
          localResults.vitallens = { error: e.message };
        })
        .finally(() => onComplete(localResults));
    } else {
      onComplete(localResults);
    }
  }

  const progressPct = ((SCAN_DURATION_S - countdown) / SCAN_DURATION_S) * 100;
  const measuring = !liveVitals;

  return (
    <div className="scan-screen">
      <div className="scan-card">
        <h2>Face Scan</h2>

        {status === 'init' && (
          <div className="scan-loading">
            <div className="scan-spinner" />
            <p className="scan-loading-msg">{loadingMsg}</p>
          </div>
        )}

        {/* Video always in DOM so ref is available during async init */}
        <div
          className="scan-video-wrap"
          style={{ display: status === 'ready' || status === 'scanning' ? 'block' : 'none' }}
        >
          <video ref={videoRef} className="scan-video" playsInline muted />
          <canvas ref={canvasRef} width={CANVAS_W} height={CANVAS_H} className="scan-canvas-hidden" />
          {status === 'scanning' && (
            <div className="scan-hud">
              <span className="scan-countdown">{countdown}s</span>
            </div>
          )}
        </div>


        {status === 'scanning' && (
          <>
            <div className="scan-progress-track">
              <div className="scan-progress-bar" style={{ width: `${progressPct}%` }} />
            </div>

            {/* Live vitals panel */}
            <div className="live-vitals-panel">
              {measuring && (
                <p className="live-vitals-hint">Stay still — reading your signals…</p>
              )}
              <div className="live-vitals-grid">
                <LiveVitalChip
                  icon="❤️"
                  label="Heart Rate"
                  value={liveVitals?.restingHR}
                  unit="bpm"
                  measuring={measuring}
                />
                <LiveVitalChip
                  icon="📊"
                  label="HRV"
                  value={liveVitals?.hrvRmssd}
                  unit="ms"
                  measuring={measuring}
                />
                <LiveVitalChip
                  icon="🫁"
                  label="Resp. Rate"
                  value={liveVitals?.respRate}
                  unit="/min"
                  measuring={measuring}
                />
              </div>
              {!measuring && (
                <p className="live-vitals-hint live-updating">
                  <span className="live-dot" /> Updating live · final result after scan completes
                </p>
              )}
            </div>
          </>
        )}

        {(status === 'ready' || status === 'scanning') && qualityIssues.length > 0 && (
          <div className="quality-issues">
            {qualityIssues.map((issue, i) => (
              <div key={i} className="quality-issue">⚠ {issue}</div>
            ))}
          </div>
        )}

        {status === 'ready' && (
          <p className="scan-tip">
            Centre your face, ensure even lighting, and stay still for 30 seconds.
          </p>
        )}

        {status === 'ready' && (
          <button className="btn-primary" onClick={startScan}>
            Start scan
          </button>
        )}

        {status === 'processing' && (
          <div className="scan-loading">
            <div className="scan-spinner" />
            <p className="scan-loading-msg">Finalising your results…</p>
          </div>
        )}

        {status === 'error' && (
          <div className="scan-error">
            <p>Camera access failed or was denied.</p>
          </div>
        )}

        <button className="btn-secondary" onClick={onSkip}>
          {status === 'scanning' ? 'Cancel scan' : 'Skip — questionnaire only'}
        </button>
      </div>
    </div>
  );
}
