import { BMI_THRESHOLDS, WAIST_THRESHOLDS, WAIST_RISK_THRESHOLDS, HRV_MEDIANS, HR_THRESHOLDS, RESP_NORMAL } from './anchors.js';
import { WEIGHTS_WITH_SCAN, WEIGHTS_NO_SCAN } from './weights.js';

function getBand(score) {
  if (score >= 80) return 'good';
  if (score >= 60) return 'moderate';
  return 'elevated';
}

function getHrvMedian(age) {
  if (age < 30) return HRV_MEDIANS['18-29'];
  if (age < 40) return HRV_MEDIANS['30-39'];
  if (age < 50) return HRV_MEDIANS['40-49'];
  if (age < 60) return HRV_MEDIANS['50-59'];
  return HRV_MEDIANS['60+'];
}

function scoreMetabolic(profile) {
  const { heightCm, weightKg, waistCm, sex, age, activity, familyHistoryDiabetes } = profile;
  let penalty = 0;
  const drivers = [];

  // BMI (Asian-Indian cut-offs)
  const bmi = weightKg / ((heightCm / 100) ** 2);
  if (bmi < BMI_THRESHOLDS.underweight) {
    penalty += 12;
    drivers.push({ key: 'bmi_underweight', label: 'Underweight BMI', penalty: 12 });
  } else if (bmi >= BMI_THRESHOLDS.obeseHigh) {
    penalty += 35;
    drivers.push({ key: 'bmi_obese_high', label: 'BMI in obese range', penalty: 35 });
  } else if (bmi >= BMI_THRESHOLDS.overweightMax + 0.1) {
    penalty += 25;
    drivers.push({ key: 'bmi_obese', label: 'BMI in obese range', penalty: 25 });
  } else if (bmi >= BMI_THRESHOLDS.normalMax + 0.1) {
    penalty += 10;
    drivers.push({ key: 'bmi_overweight', label: 'Overweight BMI', penalty: 10 });
  }

  // Abdominal obesity
  const waistThreshold = sex === 'male' ? WAIST_THRESHOLDS.male : WAIST_THRESHOLDS.female;
  if (waistCm >= waistThreshold) {
    penalty += 15;
    drivers.push({ key: 'waist', label: 'Abdominal obesity', penalty: 15 });
  }

  // IDRS (Indian Diabetes Risk Score)
  let idrs = 0;
  if (age >= 50) idrs += 30;
  else if (age >= 35) idrs += 20;

  const waistRisk = WAIST_RISK_THRESHOLDS[sex === 'male' ? 'male' : 'female'];
  if (waistCm >= waistRisk.high) idrs += 20;
  else if (waistCm >= waistRisk.moderate) idrs += 10;

  if (activity === 'sedentary') idrs += 20;
  else if (activity === 'moderate') idrs += 10;

  if (familyHistoryDiabetes === 'both_parents') idrs += 20;
  else if (familyHistoryDiabetes === 'one_parent') idrs += 10;

  if (idrs >= 60) {
    penalty += 25;
    drivers.push({ key: 'idrs_high', label: 'High diabetes risk (IDRS)', penalty: 25 });
  } else if (idrs >= 30) {
    penalty += 12;
    drivers.push({ key: 'idrs_moderate', label: 'Moderate diabetes risk (IDRS)', penalty: 12 });
  }

  return { score: Math.max(0, 100 - penalty), drivers };
}

function scoreLifestyle(profile) {
  const { smoker, alcoholUnitsPerWeek, activity, sleepHours } = profile;
  let penalty = 0;
  const drivers = [];

  if (smoker === 'current') {
    penalty += 30;
    drivers.push({ key: 'smoking', label: 'Current smoker', penalty: 30 });
  } else if (smoker === 'former') {
    penalty += 8;
    drivers.push({ key: 'smoking_former', label: 'Former smoker', penalty: 8 });
  }

  if (alcoholUnitsPerWeek > 14) {
    penalty += 14;
    drivers.push({ key: 'alcohol_high', label: 'High alcohol intake', penalty: 14 });
  } else if (alcoholUnitsPerWeek > 7) {
    penalty += 6;
    drivers.push({ key: 'alcohol_moderate', label: 'Moderate alcohol intake', penalty: 6 });
  }

  if (activity === 'sedentary') {
    penalty += 20;
    drivers.push({ key: 'activity_sedentary', label: 'Sedentary lifestyle', penalty: 20 });
  } else if (activity === 'moderate') {
    penalty += 8;
    drivers.push({ key: 'activity_moderate', label: 'Moderate activity level', penalty: 8 });
  }

  if (sleepHours < 6 || sleepHours > 10) {
    penalty += 15;
    drivers.push({ key: 'sleep_poor', label: 'Poor sleep duration', penalty: 15 });
  } else if ((sleepHours >= 6 && sleepHours < 7) || (sleepHours > 9 && sleepHours <= 10)) {
    penalty += 6;
    drivers.push({ key: 'sleep_suboptimal', label: 'Suboptimal sleep duration', penalty: 6 });
  }

  return { score: Math.max(0, 100 - penalty), drivers };
}

function scoreCardioAutonomic(vitals, profile) {
  if (!vitals) return null;
  const { restingHR, hrvRmssd, respRate } = vitals;
  let penalty = 0;
  const drivers = [];

  if (restingHR != null) {
    if (restingHR > 100) {
      penalty += 20;
      drivers.push({ key: 'hr_high', label: 'Elevated resting heart rate', penalty: 20 });
    } else if (restingHR >= 81) {
      penalty += 8;
      drivers.push({ key: 'hr_elevated', label: 'Above-normal resting heart rate', penalty: 8 });
    } else if (restingHR < 50) {
      penalty += 10;
      drivers.push({ key: 'hr_very_low', label: 'Very low resting heart rate', penalty: 10 });
    } else if (restingHR < 60) {
      penalty += 5;
      drivers.push({ key: 'hr_low', label: 'Low resting heart rate', penalty: 5 });
    }
  }

  if (hrvRmssd != null && profile?.age) {
    const median = getHrvMedian(profile.age);
    if (hrvRmssd < median * 0.6) {
      penalty += 22;
      drivers.push({ key: 'hrv_low', label: 'Low heart rate variability', penalty: 22 });
    } else if (hrvRmssd < median * 0.85) {
      penalty += 10;
      drivers.push({ key: 'hrv_mildly_low', label: 'Mildly low heart rate variability', penalty: 10 });
    }
  }

  if (respRate != null) {
    if (respRate < RESP_NORMAL.min || respRate > RESP_NORMAL.max) {
      penalty += 5;
      drivers.push({ key: 'resp_abnormal', label: 'Abnormal respiration rate', penalty: 5 });
    }
  }

  return { score: Math.max(0, 100 - penalty), drivers };
}

function scoreStressSleep(vitals, profile) {
  let penalty = 0;
  const drivers = [];

  if (vitals?.stressIndex != null) {
    const stressPenalty = Math.round(vitals.stressIndex * 0.5);
    penalty += stressPenalty;
    if (stressPenalty > 10) {
      drivers.push({ key: 'stress_scan', label: 'Elevated stress index (scan)', penalty: stressPenalty });
    }
  } else if (profile?.selfReportedStress) {
    if (profile.selfReportedStress === 'high') {
      penalty += 25;
      drivers.push({ key: 'stress_high', label: 'High self-reported stress', penalty: 25 });
    } else if (profile.selfReportedStress === 'moderate') {
      penalty += 12;
      drivers.push({ key: 'stress_moderate', label: 'Moderate self-reported stress', penalty: 12 });
    }
  }

  // Half-weight sleep
  const sleep = profile?.sleepHours;
  if (sleep != null) {
    if (sleep < 6 || sleep > 10) {
      penalty += 7;
      drivers.push({ key: 'sleep_stress', label: 'Sleep affecting recovery', penalty: 7 });
    } else if ((sleep >= 6 && sleep < 7) || (sleep > 9 && sleep <= 10)) {
      penalty += 3;
    }
  }

  return { score: Math.max(0, 100 - penalty), drivers };
}

export function score({ vitals, profile }) {
  const metabolicResult = scoreMetabolic(profile);
  const lifestyleResult = scoreLifestyle(profile);
  const cardioResult = scoreCardioAutonomic(vitals, profile);
  const stressSleepResult = scoreStressSleep(vitals, profile);

  const hasScan = cardioResult !== null;
  const weights = hasScan ? WEIGHTS_WITH_SCAN : WEIGHTS_NO_SCAN;

  let composite;
  if (hasScan) {
    composite =
      metabolicResult.score * weights.metabolic +
      lifestyleResult.score * weights.lifestyle +
      cardioResult.score * weights.cardioAutonomic +
      stressSleepResult.score * weights.stressSleep;
  } else {
    composite =
      metabolicResult.score * weights.metabolic +
      lifestyleResult.score * weights.lifestyle +
      stressSleepResult.score * weights.stressSleep;
  }

  const finalScore = Math.round(Math.max(0, Math.min(100, composite)));

  const allDrivers = [
    ...metabolicResult.drivers,
    ...lifestyleResult.drivers,
    ...(cardioResult?.drivers ?? []),
    ...stressSleepResult.drivers,
  ].sort((a, b) => b.penalty - a.penalty);

  return {
    score: finalScore,
    band: getBand(finalScore),
    subscores: {
      metabolic: metabolicResult.score,
      lifestyle: lifestyleResult.score,
      cardioAutonomic: cardioResult?.score ?? null,
      stressSleep: stressSleepResult.score,
    },
    drivers: allDrivers,
  };
}
