const VITALS = [
  {
    key: 'restingHR',
    label: 'Heart Rate',
    unit: 'bpm',
    icon: '❤️',
    normal: '60 – 100',
    good: v => v >= 60 && v <= 80,
    ok:   v => v > 80 && v <= 100,
  },
  {
    key: 'hrvRmssd',
    label: 'HRV (RMSSD)',
    unit: 'ms',
    icon: '📈',
    normal: 'Higher = better',
    good: v => v >= 30,
    ok:   v => v >= 20,
  },
  {
    key: 'respRate',
    label: 'Respiration Rate',
    unit: '/min',
    icon: '🫁',
    normal: '12 – 20',
    good: v => v >= 12 && v <= 20,
    ok:   () => false,
  },
  {
    key: 'stressIndex',
    label: 'Stress Index',
    unit: '/ 100',
    icon: '🧠',
    normal: 'Lower = calmer',
    good: v => v <= 30,
    ok:   v => v <= 50,
  },
];

function statusColor(def, value) {
  if (value == null) return '#9ca3af';
  if (def.good(value)) return '#2d7a4f';
  if (def.ok(value))   return '#b45309';
  return '#b91c1c';
}

function VitalCard({ def, value }) {
  const color = statusColor(def, value);
  return (
    <div className="vo-card">
      <div className="vo-icon">{def.icon}</div>
      <div className="vo-value" style={{ color }}>
        {value != null ? value : '—'}
        {value != null && <span className="vo-unit"> {def.unit}</span>}
      </div>
      <div className="vo-label">{def.label}</div>
      <div className="vo-normal">{def.normal}</div>
    </div>
  );
}

export default function VitalsOnly({ vitals, onRescan, onContinue }) {
  const confidence = vitals?.confidence;

  return (
    <div className="result-screen">
      <div className="result-card">
        <h2>Scan Results</h2>

        {confidence === 'low' && (
          <div className="vo-low-confidence">
            ⚠ Signal confidence was low — try again in better lighting while staying very still.
          </div>
        )}

        <div className="vo-grid">
          {VITALS.map(def => (
            <VitalCard key={def.key} def={def} value={vitals?.[def.key] ?? null} />
          ))}
        </div>

        <p className="vo-disclaimer">
          These are <strong>estimates</strong> from a 30-second face scan. Heart rate is the most
          reliable signal. Compare against a pulse oximeter or smartwatch to validate.
        </p>

        <button className="btn-primary" onClick={onRescan}>
          Scan again
        </button>
        <button className="btn-secondary" onClick={onContinue} style={{ marginTop: 10 }}>
          Continue to full health score →
        </button>
      </div>
    </div>
  );
}
