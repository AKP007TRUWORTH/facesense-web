import { useState } from 'react';

export const STEPS = {
  CONSENT: 'consent',
  SCAN: 'scan',
  VITALS: 'vitals',       // scan-only result (no questionnaire)
  QUESTIONNAIRE: 'questionnaire',
  RESULT: 'result',
};

export function useScanFlow() {
  const [step, setStep] = useState(STEPS.CONSENT);
  const [vitals, setVitals] = useState(null);
  const [profile, setProfile] = useState(null);

  function goToScan() { setStep(STEPS.SCAN); }
  function goToVitals() { setStep(STEPS.VITALS); }
  function goToQuestionnaire() { setStep(STEPS.QUESTIONNAIRE); }
  function goToResult() { setStep(STEPS.RESULT); }
  function reset() {
    setStep(STEPS.CONSENT);
    setVitals(null);
    setProfile(null);
  }

  return { step, vitals, setVitals, profile, setProfile, goToScan, goToVitals, goToQuestionnaire, goToResult, reset };
}
