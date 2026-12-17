const mongoose = require('mongoose');
const { Application, STATUSES } = require('../models/Application');

// Only these fields may be set by the client. This stops someone from
// sending { "user": "<another id>" } to steal or overwrite someone else's data.
const EDITABLE_FIELDS = ['company', 'role', 'status', 'location', 'appliedDate', 'link', 'notes'];

function pickEditableFields(body) {
  const data = {};
  for (const field of EDITABLE_FIELDS) {
    if (body && body[field] !== undefined) data[field] = body[field];
  }
  return data;
}

// Escapes characters like "." and "*" so a search is treated as plain text, not a regex.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// GET /api/applications?status=Interview&search=goo
async function getApplications(req, res) {
  const { status, search } = req.query;
  const filter = { user: req.userId }; // always scope to the logged-in user

  if (status) {
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(', ')}` });
    }
    filter.status = status;
  }

  if (typeof search === 'string' && search.trim()) {
    filter.company = { $regex: escapeRegex(search.trim()), $options: 'i' }; // case-insensitive
  }

  const applications = await Application.find(filter).sort({ appliedDate: -1, createdAt: -1 });
  res.json(applications);
}

// GET /api/applications/summary  ->  { total: 5, byStatus: { Applied: 3, ... } }
async function getSummary(req, res) {
  // Aggregation pipelines don't auto-convert strings to ObjectIds, so we do it ourselves.
  const rows = await Application.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(req.userId) } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  // Start every status at 0 so the frontend always receives all of them.
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  let total = 0;
  for (const row of rows) {
    byStatus[row._id] = row.count;
    total += row.count;
  }

  res.json({ total, byStatus });
}

// POST /api/applications
async function createApplication(req, res) {
  const application = await Application.create({
    ...pickEditableFields(req.body),
    user: req.userId, // taken from the token, never from the request body
  });
  res.status(201).json(application);
}

// PUT /api/applications/:id  (used for editing and for quick status changes)
async function updateApplication(req, res) {

  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid application id' });
  }

  const application = await Application.findOneAndUpdate(
    { _id: id, user: req.userId }, // the user check means you can't edit other people's applications
    pickEditableFields(req.body),
    { returnDocument: 'after', runValidators: true } // return the updated doc, and re-run schema validation
  );
  if (!application) {
    return res.status(404).json({ message: 'Application not found' });
  }

  res.json(application);
}

// DELETE /api/applications/:id
async function deleteApplication(req, res) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid application id' });
  }

  const application = await Application.findOneAndDelete({ _id: id, user: req.userId });
  if (!application) {
    return res.status(404).json({ message: 'Application not found' });
  }

  res.json({ message: 'Application deleted' });
}

module.exports = { getApplications, getSummary, createApplication, updateApplication, deleteApplication };
