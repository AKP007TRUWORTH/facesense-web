export default function Consent({ onConsent }) {
  return (
    <div className="consent-screen">
      <div className="consent-card">
        <h1>FaceSense</h1>
        <p className="tagline">Your wellness score in minutes</p>

        <div className="consent-body">
          <h2>Before we begin</h2>
          <p>
            FaceSense uses your device camera to estimate a few health signals,
            then combines them with a short questionnaire to produce a personalised
            wellness score.
          </p>
          <ul>
            <li>Your video is processed <strong>entirely on your device</strong> — it is never uploaded or stored.</li>
            <li>No data leaves your browser. A page refresh clears everything.</li>
            <li>This is a <strong>wellness indicator, not a medical diagnosis.</strong></li>
          </ul>
          <p>
            By continuing you consent to camera access for the duration of the scan.
          </p>
        </div>

        <button className="btn-primary" onClick={onConsent}>
          I understand — let's start
        </button>
      </div>
    </div>
  );
}
