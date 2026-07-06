import { useState } from 'react';
import { QUESTIONS } from './questions.js';

function QuestionField({ q, value, onChange }) {
  if (q.type === 'number') {
    return (
      <input
        type="number"
        placeholder={q.placeholder}
        min={q.min}
        max={q.max}
        value={value ?? ''}
        onChange={e => onChange(Number(e.target.value))}
      />
    );
  }
  if (q.type === 'select') {
    return (
      <div className="option-group">
        {q.options.map(opt => (
          <button
            key={opt.value}
            className={`option-btn${value === opt.value ? ' selected' : ''}`}
            onClick={() => onChange(opt.value)}
            type="button"
          >
            {opt.label}
          </button>
        ))}
      </div>
    );
  }
  if (q.type === 'height_weight') {
    return (
      <div className="height-weight-row">
        <div>
          <label>Height (cm)</label>
          <input
            type="number"
            placeholder="cm"
            min={100}
            max={250}
            value={value?.heightCm ?? ''}
            onChange={e => onChange({ ...value, heightCm: Number(e.target.value) })}
          />
        </div>
        <div>
          <label>Weight (kg)</label>
          <input
            type="number"
            placeholder="kg"
            min={30}
            max={300}
            value={value?.weightKg ?? ''}
            onChange={e => onChange({ ...value, weightKg: Number(e.target.value) })}
          />
        </div>
      </div>
    );
  }
  return null;
}

function mapAnswersToProfile(answers) {
  const profile = {};
  QUESTIONS.forEach(q => {
    const val = answers[q.id];
    if (q.type === 'height_weight') {
      if (val?.heightCm) profile.heightCm = val.heightCm;
      if (val?.weightKg) profile.weightKg = val.weightKg;
    } else if (val !== undefined) {
      profile[q.mapTo] = val;
    }
  });
  return profile;
}

export default function Questionnaire({ onComplete }) {
  const [answers, setAnswers] = useState({});

  function handleChange(id, value) {
    setAnswers(prev => ({ ...prev, [id]: value }));
  }

  function isComplete() {
    return QUESTIONS.every(q => {
      if (q.type === 'height_weight') {
        return answers[q.id]?.heightCm && answers[q.id]?.weightKg;
      }
      return answers[q.id] !== undefined && answers[q.id] !== '';
    });
  }

  function handleSubmit() {
    if (!isComplete()) return;
    onComplete(mapAnswersToProfile(answers));
  }

  return (
    <div className="questionnaire-screen">
      <div className="questionnaire-card">
        <h2>Health Profile</h2>
        <p className="subtitle">10 questions · takes about 2 minutes</p>

        <div className="questions-list">
          {QUESTIONS.map(q => (
            <div key={q.id} className="question-item">
              <label className="question-label">{q.label}</label>
              {q.hint && <p className="question-hint">{q.hint}</p>}
              <QuestionField
                q={q}
                value={answers[q.id]}
                onChange={val => handleChange(q.id, val)}
              />
            </div>
          ))}
        </div>

        <button
          className={`btn-primary${isComplete() ? '' : ' disabled'}`}
          onClick={handleSubmit}
          disabled={!isComplete()}
        >
          See my score
        </button>
      </div>
    </div>
  );
}
