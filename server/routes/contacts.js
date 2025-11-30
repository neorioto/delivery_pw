const express = require('express');
const router = express.Router();
const contactsController = require('../controllers/contactsController');
const { isAuthenticated, isManager } = require('../middleware/auth');

router.get('/staff', contactsController.getStaff);
router.get('/info', contactsController.getInfo);
router.post('/request', contactsController.submitRequest);

router.get('/requests', isAuthenticated, isManager, contactsController.getRequests);
router.patch('/requests/:id/status', isAuthenticated, isManager, contactsController.updateRequestStatus);

router.post('/tastings', isAuthenticated, contactsController.createTasting);
router.get('/tastings', isAuthenticated, contactsController.getTastingRequests);
router.get('/tastings/my', isAuthenticated, contactsController.getMyTastings);
router.patch('/tastings/:id/status', isAuthenticated, isManager, contactsController.updateTastingStatus);

module.exports = router;