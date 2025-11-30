const express = require('express');
const router = express.Router();
const creditController = require('../controllers/creditController');
const { isAuthenticated, isManager } = require('../middleware/auth');

router.get('/offers', creditController.getOffers);
router.post('/calculate', creditController.calculate);
router.post('/apply', isAuthenticated, creditController.apply);
router.get('/applications/me', isAuthenticated, creditController.getMyApplications);
router.get('/applications', isAuthenticated, isManager, creditController.getApplications);
router.patch('/applications/:id/status', isAuthenticated, isManager, creditController.updateStatus);

module.exports = router;