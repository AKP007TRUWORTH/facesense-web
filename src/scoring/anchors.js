// TODO: clinical review — all thresholds are heuristics, not clinically validated

export const BMI_THRESHOLDS = {
  underweight: 18.0,
  normalMax: 22.9,
  overweightMax: 24.9,
  obeseHigh: 30.0,
};

export const WAIST_THRESHOLDS = {
  male: 90,
  female: 80,
};

export const WAIST_RISK_THRESHOLDS = {
  male: { moderate: 90, high: 100 },
  female: { moderate: 80, high: 90 },
};

// HRV RMSSD age-normed medians (ms) — Indian population estimate
export const HRV_MEDIANS = {
  '18-29': 42,
  '30-39': 37,
  '40-49': 30,
  '50-59': 25,
  '60+': 20,
};

export const HR_THRESHOLDS = {
  lowLow: 50,
  low: 59,
  normalMin: 60,
  normalMax: 80,
  elevatedMax: 100,
};

export const RESP_NORMAL = { min: 12, max: 20 };
