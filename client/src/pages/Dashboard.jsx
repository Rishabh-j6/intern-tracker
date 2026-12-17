import { useEffect, useState } from 'react';
import { api, STATUSES } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Summary from '../components/Summary.jsx';
import ApplicationForm from '../components/ApplicationForm.jsx';
import ApplicationList from '../components/ApplicationList.jsx';

export default function Dashboard() {
  const { auth, logout } = useAuth();
  const token = auth.token;

  const [applications, setApplications] = useState([]);
  const [summary, setSummary] = useState(null);
  const [filters, setFilters] = useState({ status: '', search: '' });
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null); // the application being edited, or null when adding
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // A 401 means the token expired or is invalid, so send the user back to the login page.
  function handleError(err) {
    if (err.status === 401) logout();
    else setError(err.message);
  }

  async function loadApplications() {
    try {
      setApplications(await api.getApplications(token, filters));
      setError('');
    } catch (err) {
      handleError(err);
    } finally {
      setLoading(false);
    }
  }

  async function loadSummary() {
    try {
      setSummary(await api.getSummary(token));
    } catch (err) {
      handleError(err);
    }
  }

  // Reload both after any change so the list and the counts never disagree.
  async function refresh() {
    await Promise.all([loadApplications(), loadSummary()]);
  }

  useEffect(() => {
    loadSummary();
  }, []);

  // Re-fetch whenever a filter changes. The 300ms timer is a "debounce": while the user is
  // still typing, each keystroke cancels the previous timer, so we send one request, not one per letter.
  useEffect(() => {
    const timer = setTimeout(loadApplications, 300);
    return () => clearTimeout(timer);
  }, [filters]);

  function openAddForm() {
    setEditing(null);
    setShowForm(true);
  }

  function openEditForm(application) {
    setEditing(application);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditing(null);
  }

  // Called by the form. If it throws, the form shows the error message.
  async function handleSave(data) {
    try {
      if (editing) await api.updateApplication(token, editing._id, data);
      else await api.createApplication(token, data);
    } catch (err) {
      if (err.status === 401) logout();
      throw err;
    }
    closeForm();
    await refresh();
  }

  async function handleStatusChange(application, status) {
    try {
      await api.updateApplication(token, application._id, { status });
      await refresh();
    } catch (err) {
      handleError(err);
    }
  }

  async function handleDelete(application) {
    if (!window.confirm(`Delete your ${application.company} application?`)) return;
    try {
      await api.deleteApplication(token, application._id);
      await refresh();
    } catch (err) {
      handleError(err);
    }
  }

  const hasFilters = Boolean(filters.status || filters.search);

  return (
    <div className="dashboard">
      <header className="topbar">
        <h1>Intern Tracker</h1>
        <div className="topbar-user">
          <span className="muted">{auth.user.name}</span>
          <button onClick={logout}>Log out</button>
        </div>
      </header>

      <Summary
        summary={summary}
        activeStatus={filters.status}
        onSelect={(status) => setFilters({ ...filters, status: filters.status === status ? '' : status })}
      />

      <section className="toolbar">
        <input
          type="search"
          placeholder="Search by company"
          aria-label="Search by company"
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select
          aria-label="Filter by status"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
        >
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button className="primary" onClick={openAddForm}>Add application</button>
      </section>

      {showForm && (
        // "key" makes React create a fresh form when we switch between add and edit.
        <ApplicationForm key={editing?._id || 'new'} initial={editing} onSave={handleSave} onCancel={closeForm} />
      )}

      {error && <p className="error" role="alert">{error}</p>}

      <ApplicationList
        applications={applications}
        loading={loading}
        hasFilters={hasFilters}
        onStatusChange={handleStatusChange}
        onEdit={openEditForm}
        onDelete={handleDelete}
      />
    </div>
  );
}
