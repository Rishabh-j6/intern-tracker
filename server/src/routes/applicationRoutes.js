const express = require('express');
const requireAuth = require('../middleware/auth');
const {
  getApplications,
  getSummary,
  createApplication,
  updateApplication,
  deleteApplication,
} = require('../controllers/applicationController');

const router = express.Router();

router.use(requireAuth); // every route below needs a logged-in user

// Habit: keep fixed paths like "/summary" above parameter paths like "/:id". Express matches routes in
// order, so if a GET "/:id" route is added later, "summary" won't be mistaken for an id.
router.get('/summary', getSummary);
router.get('/', getApplications);
router.post('/', createApplication);
router.put('/:id', updateApplication);
router.delete('/:id', deleteApplication);

module.exports = router;
