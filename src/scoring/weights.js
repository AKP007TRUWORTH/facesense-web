// TODO: clinical review — weights are a starting heuristic
export const WEIGHTS_WITH_SCAN = {
  metabolic: 0.35,
  lifestyle: 0.30,
  cardioAutonomic: 0.20,
  stressSleep: 0.15,
};

export const WEIGHTS_NO_SCAN = {
  metabolic: 0.35 / 0.80,   // renormalized (cardioAutonomic dropped)
  lifestyle: 0.30 / 0.80,
  stressSleep: 0.15 / 0.80,
};
