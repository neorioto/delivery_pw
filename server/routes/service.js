const express = require('express');
const router = express.Router();
const serviceController = require('../controllers/serviceController');
const { isAuthenticated, isManager } = require('../middleware/auth');

router.post('/', serviceController.createRequest);
router.get('/availability', serviceController.getAvailability);
router.get('/my', isAuthenticated, serviceController.getMyRequests);
router.get('/', isAuthenticated, isManager, serviceController.getAllRequests);
router.patch('/:id/status', isAuthenticated, isManager, serviceController.updateStatus);
router.get('/stats/summary', isAuthenticated, isManager, serviceController.getStats);

module.exports = router;