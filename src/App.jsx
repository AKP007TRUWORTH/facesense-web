import { useScanFlow, STEPS } from './state/useScanFlow.js';
import Consent from './ui/Consent.jsx';
import CameraScan from './capture/CameraScan.jsx';
import Questionnaire from './enrichment/Questionnaire.jsx';
import ResultCard from './output/ResultCard.jsx';
import AlgoComparison from './output/AlgoComparison.jsx';
import { score } from './scoring/scoreEngine.js';

export default function App() {
  const flow = useScanFlow();

  function handleScanComplete(results) {
    flow.setVitals(results);   // store whole results object
    flow.goToVitals();
  }

  function handleScanSkip() {
    flow.setVitals(null);
    flow.goToQuestionnaire();
  }

  function handleRescan() {
    flow.setVitals(null);
    flow.goToScan();
  }

  function handleContinueToFull() {
    flow.goToQuestionnaire();
  }

  function handleQuestionnaireComplete(profile) {
    flow.setProfile(profile);
    flow.goToResult();
  }

  const result = flow.step === STEPS.RESULT && flow.profile
    ? score({ vitals: flow.vitals?.pos ?? flow.vitals, profile: flow.profile })
    : null;

  return (
    <div className="app">
      {flow.step === STEPS.CONSENT && (
        <Consent onConsent={flow.goToScan} />
      )}
      {flow.step === STEPS.SCAN && (
        <CameraScan onComplete={handleScanComplete} onSkip={handleScanSkip} />
      )}
      {flow.step === STEPS.VITALS && (
        <AlgoComparison
          results={flow.vitals}
          onRescan={handleRescan}
          onContinue={handleContinueToFull}
        />
      )}
      {flow.step === STEPS.QUESTIONNAIRE && (
        <Questionnaire onComplete={handleQuestionnaireComplete} />
      )}
      {flow.step === STEPS.RESULT && result && (
        <ResultCard result={result} vitals={flow.vitals?.pos ?? flow.vitals} onReset={flow.reset} />
      )}
    </div>
  );
}
