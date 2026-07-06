import Disclaimer from '../ui/Disclaimer.jsx';
import { getRecommendations } from './recommendations.js';

const BAND_CONFIG = {
  good: {
    label: 'Looking good',
    color: '#2d7a4f',
    bg: '#e8f5ee',
    description: 'Your indicators are in a healthy range. Keep it up!',
  },
  moderate: {
    label: 'Room to improve',
    color: '#b45309',
    bg: '#fef3c7',
    description: 'A few areas could use attention. Small changes add up.',
  },
  elevated: {
    label: 'Worth attention',
    color: '#b91c1c',
    bg: '#fee2e2',
    description: "Several indicators suggest it's worth taking action.",
  },
};

const SUBSCORE_LABELS = {
  metabolic: 'Metabolic',
  lifestyle: 'Lifestyle',
  cardioAutonomic: 'Heart & Autonomic',
  stressSleep: 'Stress & Sleep',
};

function ScoreGauge({ score, band }) {
  const config = BAND_CONFIG[band];
  const circumference = 2 * Math.PI * 54;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="score-gauge" style={{ background: config.bg }}>
      <svg width="140" height="140" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r="54" fill="none" stroke="#e5e7eb" strokeWidth="12" />
        <circle
          cx="70" cy="70" r="54" fill="none"
          stroke={config.color} strokeWidth="12"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 70 70)"
        />
      </svg>
      <div className="score-value" style={{ color: config.color }}>
        <span className="score-number">{score}</span>
        <span className="score-label">{config.label}</span>
      </div>
    </div>
  );
}

function SubScoreBar({ label, value }) {
  if (value == null) return null;
  const color = value >= 80 ? '#2d7a4f' : value >= 60 ? '#b45309' : '#b91c1c';
  return (
    <div className="subscore-row">
      <span className="subscore-label">{label}</span>
      <div className="subscore-bar-track">
        <div
          className="subscore-bar-fill"
          style={{ width: `${value}%`, background: color }}
        />
      </div>
      <span className="subscore-value">{value}</span>
    </div>
  );
}

function VitalChip({ label, value, unit, normal }) {
  if (value == null) return null;
  return (
    <div className="vital-chip">
      <span className="vital-value">{value}<span className="vital-unit">{unit}</span></span>
      <span className="vital-label">{label}</span>
      {normal && <span className="vital-normal">{normal}</span>}
    </div>
  );
}

function ScanVitals({ vitals }) {
  if (!vitals || vitals.confidence === 'mock') return null;
  const { restingHR, hrvRmssd, respRate } = vitals;
  if (!restingHR && !hrvRmssd && !respRate) return null;

  return (
    <div className="scan-vitals-section">
      <h3>Scan readings <span className="vitals-badge">estimates</span></h3>
      <div className="vitals-grid">
        <VitalChip label="Heart Rate" value={restingHR} unit=" bpm" normal="60–80 normal" />
        <VitalChip label="HRV (RMSSD)" value={hrvRmssd} unit=" ms" normal="higher = better" />
        <VitalChip label="Resp. Rate" value={respRate} unit=" /min" normal="12–20 normal" />
      </div>
      <p className="vitals-disclaimer">
        Scan estimates vary with lighting and movement. Heart rate is the most reliable signal.
      </p>
    </div>
  );
}

export default function ResultCard({ result, vitals, onReset }) {
  const recommendations = getRecommendations(result.drivers, vitals);
  const config = BAND_CONFIG[result.band];

  return (
    <div className="result-screen">
      <div className="result-card">
        <h2>Your Wellness Score</h2>

        <ScoreGauge score={result.score} band={result.band} />

        <p className="band-description">{config.description}</p>

        <ScanVitals vitals={vitals} />

        <div className="subscores-section">
          <h3>Sub-scores</h3>
          {Object.entries(result.subscores).map(([key, val]) => (
            <SubScoreBar key={key} label={SUBSCORE_LABELS[key]} value={val} />
          ))}
        </div>

        {recommendations.length > 0 && (
          <div className="recommendations-section">
            <h3>Top recommendations</h3>
            <div className="rec-list">
              {recommendations.map((rec, i) => (
                <div key={i} className="rec-card">
                  {rec.reason && <p className="rec-reason">{rec.reason}</p>}
                  <p className="rec-action">{rec.action}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        <Disclaimer />

        <button className="btn-secondary" onClick={onReset}>
          Start over
        </button>
      </div>
    </div>
  );
}
