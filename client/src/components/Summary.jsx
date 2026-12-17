import { STATUSES } from '../api.js';

// Shows the total and one count per status. Clicking a status filters the list by it.
export default function Summary({ summary, activeStatus, onSelect }) {
  if (!summary) return null;

  return (
    <section className="summary" aria-label="Application summary">
      <div className="summary-total">
        <strong>{summary.total}</strong>
        <span>Total</span>
      </div>
      {STATUSES.map((status) => (
        <button
          key={status}
          className={`summary-item status-${status} ${activeStatus === status ? 'active' : ''}`}
          onClick={() => onSelect(status)}
          aria-pressed={activeStatus === status}
        >
          <strong>{summary.byStatus[status]}</strong>
          <span>{status}</span>
        </button>
      ))}
    </section>
  );
}
