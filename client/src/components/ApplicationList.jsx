import { STATUSES } from '../api.js';

// timeZone: 'UTC' because dates are stored as UTC midnight; this keeps the day the same for every viewer.
function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function ApplicationList({ applications, loading, hasFilters, onStatusChange, onEdit, onDelete }) {
  if (loading) return <p className="empty">Loading applications...</p>;

  if (applications.length === 0) {
    return (
      <p className="empty">
        {hasFilters
          ? 'No applications match these filters.'
          : 'No applications yet. Use "Add application" to track your first one.'}
      </p>
    );
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Company</th>
            <th>Role</th>
            <th>Location</th>
            <th>Applied</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {applications.map((app) => (
            <tr key={app._id}>
              <td>
                {app.link ? (
                  <a href={app.link} target="_blank" rel="noreferrer">{app.company}</a>
                ) : (
                  app.company
                )}
                {app.notes && <div className="notes">{app.notes}</div>}
              </td>
              <td>{app.role}</td>
              <td>{app.location || '-'}</td>
              <td className="nowrap">{formatDate(app.appliedDate)}</td>
              <td>
                {/* Changing the dropdown immediately saves the new status */}
                <select
                  className={`status-select status-${app.status}`}
                  aria-label={`Status for ${app.company}`}
                  value={app.status}
                  onChange={(e) => onStatusChange(app, e.target.value)}
                >
                  {STATUSES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </td>
              <td className="actions">
                <button onClick={() => onEdit(app)}>Edit</button>
                <button className="danger" onClick={() => onDelete(app)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
