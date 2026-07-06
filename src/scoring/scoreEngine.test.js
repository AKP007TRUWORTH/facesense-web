import { describe, it, expect } from 'vitest';
import { score } from './scoreEngine.js';

const healthyProfile = {
  age: 30,
  sex: 'male',
  heightCm: 170,
  weightKg: 65,
  waistCm: 82,
  smoker: 'none',
  alcoholUnitsPerWeek: 4,
  activity: 'active',
  sleepHours: 8,
  familyHistoryDiabetes: 'none',
  selfReportedStress: 'low',
};

const healthyVitals = {
  restingHR: 68,
  hrvRmssd: 40,
  respRate: 15,
  stressIndex: 20,
};

describe('scoreEngine', () => {
  it('returns score 0-100 with valid inputs', () => {
    const result = score({ vitals: healthyVitals, profile: healthyProfile });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('healthy profile scores in good band', () => {
    const result = score({ vitals: healthyVitals, profile: healthyProfile });
    expect(result.score).toBeGreaterThanOrEqual(80);
    expect(result.band).toBe('good');
  });

  it('works without vitals (questionnaire-only)', () => {
    const result = score({ vitals: null, profile: healthyProfile });
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.subscores.cardioAutonomic).toBeNull();
  });

  it('no-scan renormalized weights produce valid score', () => {
    const r1 = score({ vitals: null, profile: healthyProfile });
    const r2 = score({ vitals: healthyVitals, profile: healthyProfile });
    expect(r1.score).toBeGreaterThan(0);
    expect(r2.score).toBeGreaterThan(0);
  });

  it('smoker gets lower score than non-smoker', () => {
    const smoker = score({ vitals: null, profile: { ...healthyProfile, smoker: 'current' } });
    const nonsmoker = score({ vitals: null, profile: healthyProfile });
    expect(smoker.score).toBeLessThan(nonsmoker.score);
  });

  it('obese profile scores lower on metabolic', () => {
    const obese = score({ vitals: null, profile: { ...healthyProfile, weightKg: 110 } });
    const normal = score({ vitals: null, profile: healthyProfile });
    expect(obese.score).toBeLessThan(normal.score);
  });

  it('high IDRS reduces metabolic score', () => {
    const highRisk = score({ vitals: null, profile: {
      ...healthyProfile, age: 55, waistCm: 105, activity: 'sedentary', familyHistoryDiabetes: 'both_parents'
    }});
    expect(highRisk.score).toBeLessThan(80);
  });

  it('elevated HR reduces cardio score', () => {
    const elevatedHR = score({ vitals: { ...healthyVitals, restingHR: 105 }, profile: healthyProfile });
    const normalHR = score({ vitals: healthyVitals, profile: healthyProfile });
    expect(elevatedHR.score).toBeLessThan(normalHR.score);
  });

  it('returns sorted drivers array', () => {
    const result = score({ vitals: null, profile: { ...healthyProfile, smoker: 'current', activity: 'sedentary' } });
    const penalties = result.drivers.map(d => d.penalty);
    for (let i = 1; i < penalties.length; i++) {
      expect(penalties[i]).toBeLessThanOrEqual(penalties[i-1]);
    }
  });

  it('returns correct band for each score range', () => {
    expect(score({ vitals: null, profile: healthyProfile }).band).toBe('good');
    const moderate = score({ vitals: null, profile: { ...healthyProfile, smoker: 'current', activity: 'sedentary', sleepHours: 5 } });
    expect(['moderate', 'elevated']).toContain(moderate.band);
  });

  it('score does not go below 0 or above 100', () => {
    const worst = score({ vitals: null, profile: {
      age: 60, sex: 'male', heightCm: 160, weightKg: 120, waistCm: 120,
      smoker: 'current', alcoholUnitsPerWeek: 20, activity: 'sedentary',
      sleepHours: 4, familyHistoryDiabetes: 'both_parents', selfReportedStress: 'high'
    }});
    expect(worst.score).toBeGreaterThanOrEqual(0);
    expect(worst.score).toBeLessThanOrEqual(100);
  });
});
