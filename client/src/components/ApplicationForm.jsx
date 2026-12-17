import { useState } from 'react';
import { STATUSES } from '../api.js';

// toLocaleDateString('en-CA') gives YYYY-MM-DD in the user's own timezone, which is what <input type="date"> needs.
const today = () => new Date().toLocaleDateString('en-CA');

function getInitialValues(application) {
  if (!application) {
    return { company: '', role: '', status: 'Applied', location: '', appliedDate: today(), link: '', notes: '' };
  }
  return {
    company: application.company,
    role: application.role,
    status: application.status,
    location: application.location,
    appliedDate: application.appliedDate.slice(0, 10), // "2026-12-13T00:00:00.000Z" -> "2026-12-13"
    link: application.link,
    notes: application.notes,
  };
}

// Used for both adding (initial = null) and editing (initial = an existing application).
export default function ApplicationForm({ initial, onSave, onCancel }) {
  const [form, setForm] = useState(() => getInitialValues(initial));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onSave(form);
    } catch (err) {
      setError(err.message); // e.g. a validation message from the backend
      setSaving(false);
    }
  }

  return (
    <form className="card app-form" onSubmit={handleSubmit}>
      <h2>{initial ? `Edit ${initial.company}` : 'New application'}</h2>

      <div className="form-grid">
        <label>
          Company
          <input name="company" value={form.company} onChange={handleChange} maxLength={100} required />
        </label>
        <label>
          Role
          <input name="role" value={form.role} onChange={handleChange} maxLength={100} required />
        </label>
        <label>
          Status
          <select name="status" value={form.status} onChange={handleChange}>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Applied on
          <input name="appliedDate" type="date" value={form.appliedDate} onChange={handleChange} required />
        </label>
        <label>
          Location
          <input name="location" value={form.location} onChange={handleChange} maxLength={100} />
        </label>
        <label>
          Job link
          <input name="link" type="url" placeholder="https://" value={form.link} onChange={handleChange} />
        </label>
      </div>

      <label>
        Notes
        <textarea name="notes" rows={3} value={form.notes} onChange={handleChange} maxLength={1000} />
      </label>

      {error && <p className="error" role="alert">{error}</p>}

      <div className="form-actions">
        <button type="button" onClick={onCancel}>Cancel</button>
        <button className="primary" disabled={saving}>
          {saving ? 'Saving...' : 'Save application'}
        </button>
      </div>
    </form>
  );
}
