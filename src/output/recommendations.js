// Each entry: { reason, action }
// reason = why this flag was raised (includes the actual value where possible)
// action = what to do about it

const RECOMMENDATION_MAP = {
  bmi_underweight: {
    reason: 'Your BMI is below 18.5, which is below the healthy range for the Indian population.',
    action: 'Consider consulting a nutritionist — gradual, nutrient-dense weight gain can improve energy and metabolic health.',
  },
  bmi_overweight: {
    reason: 'Your BMI is in the overweight range (23–25) by Asian-Indian cut-offs, which are lower than standard WHO thresholds.',
    action: 'Even a 3–5% weight reduction can meaningfully lower blood sugar and cardiovascular risk.',
  },
  bmi_obese: {
    reason: 'Your BMI is above 25, placing you in the obese range by Asian-Indian standards.',
    action: 'Weight management through diet and regular activity is one of the highest-impact changes for long-term health.',
  },
  bmi_obese_high: {
    reason: 'Your BMI is above 30, placing you in the high-risk obese range.',
    action: 'Weight management through diet and regular activity is one of the highest-impact changes for long-term health.',
  },
  waist: {
    reason: 'Your waist circumference exceeds the Indian-specific threshold (90 cm for men, 80 cm for women), indicating abdominal fat accumulation.',
    action: 'Reducing waist size through diet and activity significantly lowers diabetes and heart disease risk.',
  },
  idrs_high: {
    reason: 'Your Indian Diabetes Risk Score (IDRS) is high based on your age, waist size, activity level, and family history.',
    action: 'Regular fasting blood sugar checks are worthwhile. Early lifestyle changes can delay or prevent onset.',
  },
  idrs_moderate: {
    reason: 'Your Indian Diabetes Risk Score (IDRS) is moderate — a combination of age, waist, activity, or family history factors.',
    action: 'Staying active and managing weight are key preventive steps. Annual blood sugar screening is a good idea.',
  },
  smoking: {
    reason: 'You reported currently smoking, which has a large negative impact across cardiovascular, metabolic, and lung health.',
    action: 'Quitting smoking is the single highest-impact change you can make. Consider nicotine replacement or a cessation programme.',
  },
  smoking_former: {
    reason: 'Your past smoking history is factored into the score — prior smoking carries some residual risk.',
    action: 'Keep up the smoke-free streak. The health benefit of quitting compounds significantly over time.',
  },
  alcohol_high: {
    reason: 'You reported drinking more than 14 units per week, above the low-risk guideline.',
    action: 'Reducing to under 14 units per week lowers liver stress, blood pressure, and cancer risk.',
  },
  alcohol_moderate: {
    reason: 'You reported drinking 8–14 units per week, above the optimal range.',
    action: 'Keeping alcohol under 7 units per week is associated with better cardiovascular and metabolic outcomes.',
  },
  activity_sedentary: {
    reason: 'You reported a sedentary lifestyle with little or no regular exercise.',
    action: '30 minutes of brisk walking most days reduces metabolic risk and improves cardiovascular fitness significantly.',
  },
  activity_moderate: {
    reason: 'You reported moderate activity (1–3 days/week), below the recommended level.',
    action: 'Increasing to 4+ active days per week would benefit your heart, metabolism, and stress resilience.',
  },
  sleep_poor: {
    reason: 'Your sleep duration is outside the optimal 7–9 hour window, which impacts recovery, hormones, and cardiovascular health.',
    action: 'Prioritising 7–9 hours of sleep is one of the most impactful changes for overall wellness.',
  },
  sleep_suboptimal: {
    reason: 'Your sleep is slightly outside the 7–9 hour optimal range.',
    action: 'Aiming for 7–9 hours would improve recovery, mood, and stress resilience.',
  },
  hr_high: {
    reason: null, // filled in dynamically with actual value
    action: 'Regular aerobic exercise (walking, cycling) is the most effective way to lower resting heart rate over time.',
  },
  hr_elevated: {
    reason: null,
    action: 'Regular cardio activity can bring resting heart rate into the 60–80 range over weeks.',
  },
  hr_very_low: {
    reason: null,
    action: "If you're not a trained athlete, a resting HR below 50 is worth discussing with a doctor.",
  },
  hr_low: {
    reason: null,
    action: 'A slightly low resting heart rate is usually fine for fit individuals — worth monitoring.',
  },
  hrv_low: {
    reason: null,
    action: 'Improving sleep quality, reducing stress, and regular aerobic exercise are the best evidence-based ways to raise HRV.',
  },
  hrv_mildly_low: {
    reason: null,
    action: 'HRV responds well to consistent sleep, stress reduction, and aerobic exercise over weeks.',
  },
  resp_abnormal: {
    reason: null,
    action: 'Ensure you were sitting still in good lighting for the full scan — movement and poor lighting affect this reading.',
  },
  stress_scan: {
    reason: null,
    action: 'Diaphragmatic breathing (4–7–8 technique), regular breaks, and consistent sleep are evidence-based stress reducers.',
  },
  stress_high: {
    reason: 'You reported high stress levels this month, which has a broad negative effect on sleep, immunity, and metabolic health.',
    action: 'Consider structured stress-reduction: daily movement, a consistent sleep schedule, and limiting screen time before bed.',
  },
  stress_moderate: {
    reason: 'You reported moderate stress levels, which contributes to the stress & sleep sub-score.',
    action: 'Regular exercise, mindfulness, and a consistent sleep routine can meaningfully reduce chronic stress.',
  },
  sleep_stress: {
    reason: 'Your sleep duration is affecting your stress and recovery score.',
    action: 'Better sleep quality is one of the fastest ways to improve stress resilience and daytime energy.',
  },
};

function buildReason(key, vitals) {
  switch (key) {
    case 'hr_high':
      return `Your resting heart rate was measured at ${vitals?.restingHR} bpm, above the normal range of 60–100 bpm and elevated enough to affect the cardio score.`;
    case 'hr_elevated':
      return `Your resting heart rate was ${vitals?.restingHR} bpm, slightly above the optimal 60–80 range.`;
    case 'hr_very_low':
      return `Your resting heart rate was ${vitals?.restingHR} bpm, below 50 bpm.`;
    case 'hr_low':
      return `Your resting heart rate was ${vitals?.restingHR} bpm, slightly below 60.`;
    case 'hrv_low':
      return `Your HRV (RMSSD) was ${vitals?.hrvRmssd} ms, well below the age-adjusted median. Lower HRV indicates reduced autonomic recovery capacity.`;
    case 'hrv_mildly_low':
      return `Your HRV (RMSSD) was ${vitals?.hrvRmssd} ms, mildly below the average for your age group. HRV is a marker of recovery and stress resilience.`;
    case 'resp_abnormal':
      return `Your respiration rate was estimated at ${vitals?.respRate} breaths/min — outside the normal range of 12–20. This estimate is sensitive to movement during the scan.`;
    case 'stress_scan':
      return `Your HRV-based stress index was ${vitals?.stressIndex}/100. A lower HRV typically reflects higher autonomic stress load.`;
    default:
      return RECOMMENDATION_MAP[key]?.reason ?? null;
  }
}

export function getRecommendations(drivers, vitals, maxCount = 3) {
  return drivers
    .slice(0, maxCount)
    .map(d => {
      const entry = RECOMMENDATION_MAP[d.key];
      if (!entry) return null;
      const reason = buildReason(d.key, vitals) ?? entry.reason;
      return { reason, action: entry.action };
    })
    .filter(Boolean);
}
