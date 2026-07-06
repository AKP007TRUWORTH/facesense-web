import { useState } from 'react';

const ALGOS = [
  { key: 'pos',       label: 'Our POS',      desc: 'Wang et al. 2017',              color: '#2d7a4f' },
  { key: 'vitallens', label: 'VitalLens API', desc: 'rouast.com — server-side rPPG', color: '#0f766e' },
];

function HrBar({ value, reference, color }) {
  const max = 180;
  const pct = value != null ? Math.min(100, (value / max) * 100) : 0;
  const refPct = reference != null ? Math.min(100, (reference / max) * 100) : null;
  return (
    <div className="algo-bar-wrap">
      <div className="algo-bar-track">
        <div className="algo-bar-fill" style={{ width: `${pct}%`, background: color }} />
        {refPct != null && (
          <div className="algo-bar-ref" style={{ left: `${refPct}%` }} title="Reference HR" />
        )}
      </div>
    </div>
  );
}

function PpgSparkline({ data, color }) {
  if (!data || data.length < 2) return null;
  const W = 260, H = 40;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * W;
    const y = H - ((v - min) / range) * (H - 4) - 2;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <div className="vl-sparkline-wrap">
      <span className="vl-sparkline-label">PPG waveform</span>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="vl-sparkline">
        <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

// Side-by-side comparison row for a single vital
function VitalCompareRow({ icon, label, normal, unit, posVal, vlVal }) {
  const hasBoth = posVal != null && vlVal != null;
  const diff = hasBoth ? vlVal - posVal : null;

  function Cell({ value, color }) {
    return (
      <div className="vc-cell">
        {value != null
          ? <span className="vc-value" style={{ color }}>{value}<span className="vc-unit"> {unit}</span></span>
          : <span className="vc-empty">—</span>}
      </div>
    );
  }

  return (
    <div className="vc-row">
      <div className="vc-meta">
        <span className="vc-icon">{icon}</span>
        <div>
          <div className="vc-label">{label}</div>
          <div className="vc-normal">{normal}</div>
        </div>
      </div>
      <div className="vc-values">
        <Cell value={posVal} color="#2d7a4f" />
        <Cell value={vlVal}  color="#0f766e" />
      </div>
    </div>
  );
}

export default function AlgoComparison({ results, onRescan, onContinue }) {
  const [refHr, setRefHr] = useState('');
  const reference = refHr ? parseInt(refHr, 10) : null;
  const pos = results?.pos;
  const vl  = results?.vitallens;

  return (
    <div className="result-screen">
      <div className="result-card">
        <h2>Algorithm Comparison</h2>
        <p className="subtitle">Same 60s scan — two methods</p>

        {/* Reference input */}
        <div className="ref-input-row">
          <label className="ref-label">Your Watch/Whoop reading (bpm)</label>
          <input
            type="number"
            className="ref-input"
            placeholder="e.g. 72"
            value={refHr}
            onChange={e => setRefHr(e.target.value)}
            min={30} max={200}
          />
        </div>

        {/* HR comparison rows */}
        <div className="algo-table">
          {ALGOS.map(algo => {
            const res = results?.[algo.key];
            const hr = res?.restingHR ?? null;
            const confidence = res?.confidence;
            const apiError = res?.error ?? null;
            const diff = hr != null && reference != null ? hr - reference : null;
            const isVL = algo.key === 'vitallens';

            return (
              <div key={algo.key} className="algo-row">
                <div className="algo-row-header">
                  <div>
                    <span className="algo-name">{algo.label}</span>
                    <span className="algo-desc">{algo.desc}</span>
                  </div>
                  <div className="algo-hr-block">
                    {hr != null ? (
                      <>
                        <span className="algo-hr-value" style={{ color: algo.color }}>{hr}</span>
                        <span className="algo-hr-unit"> bpm</span>
                        {diff != null && (
                          <span className={`algo-diff ${Math.abs(diff) <= 5 ? 'good' : Math.abs(diff) <= 10 ? 'ok' : 'bad'}`}>
                            {diff > 0 ? `+${diff}` : diff}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="algo-failed">No signal</span>
                    )}
                  </div>
                </div>

                <HrBar value={hr} reference={reference} color={algo.color} />

                {isVL && res?.ppgWaveform && (
                  <PpgSparkline data={res.ppgWaveform} color={algo.color} />
                )}

                {confidence === 'low' && hr != null && (
                  <span className="algo-low-conf">low confidence</span>
                )}
                {apiError && (
                  <span className="algo-low-conf" title={apiError}>
                    API error — {apiError.includes('not set') ? 'add VITE_VITALLENS_API_KEY to .env' : 'check console'}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Side-by-side vitals comparison */}
        {(pos || vl) && (
          <div className="algo-extra-vitals">
            <div className="vc-header">
              <span />
              <div className="vc-col-labels">
                <span style={{ color: '#2d7a4f' }}>POS</span>
                <span style={{ color: '#0f766e' }}>VitalLens</span>
              </div>
            </div>

            <VitalCompareRow
              icon="📈" label="SDNN" unit="ms" normal="higher = better"
              posVal={pos?.hrvSdnn ?? null}
              vlVal={vl?.hrvSdnn ?? null}
            />
            <VitalCompareRow
              icon="💓" label="RMSSD" unit="ms" normal="higher = better"
              posVal={pos?.hrvRmssd ?? null}
              vlVal={vl?.hrvRmssd ?? null}
            />
            <VitalCompareRow
              icon="🫁" label="Resp. Rate" unit="/min" normal="12–20 normal"
              posVal={pos?.respRate ?? null}
              vlVal={vl?.respRate ?? null}
            />

            {/* Stress index — POS only */}
            {pos?.stressIndex != null && (
              <div className="vc-row">
                <div className="vc-meta">
                  <span className="vc-icon">🧠</span>
                  <div>
                    <div className="vc-label">Stress Index</div>
                    <div className="vc-normal">lower = calmer</div>
                  </div>
                </div>
                <div className="vc-values">
                  <span className="vc-value" style={{ color: pos.stressIndex <= 30 ? '#2d7a4f' : pos.stressIndex <= 50 ? '#b45309' : '#b91c1c' }}>
                    {pos.stressIndex}<span className="vc-unit"> /100</span>
                  </span>
                  <span className="vc-empty">—</span>
                </div>
              </div>
            )}

            {/* Signal quality — VitalLens only */}
            {vl?.avgPpgConf != null && (
              <div className="vc-row">
                <div className="vc-meta">
                  <span className="vc-icon">✅</span>
                  <div>
                    <div className="vc-label">PPG Signal Conf.</div>
                    <div className="vc-normal">higher = cleaner</div>
                  </div>
                </div>
                <div className="vc-values">
                  <span className="vc-empty">—</span>
                  <span className="vc-value" style={{ color: '#0f766e' }}>{vl.avgPpgConf}<span className="vc-unit"> %</span></span>
                </div>
              </div>
            )}
          </div>
        )}

        <p className="vo-disclaimer">
          POS is computed locally on-device. VitalLens uses a server-side deep learning model.
        </p>

        <button className="btn-primary" onClick={onRescan}>Scan again</button>
        <button className="btn-secondary" onClick={onContinue} style={{ marginTop: 10 }}>
          Continue to full health score &rarr;
        </button>
      </div>
    </div>
  );
}
