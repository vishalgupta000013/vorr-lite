const express = require('express');
const router = express.Router();
const {
  getAllServices,
  createService,
  deleteService,
  simulateFailure,
  seedDemoTopology,
} = require('../controllers/serviceController');
const { validateObjectId } = require('../middleware/errorMiddleware');

router.route('/').get(getAllServices).post(createService);
router.post('/seed', seedDemoTopology);
router.get('/:id/blast-radius', validateObjectId, simulateFailure);
router.delete('/:id', validateObjectId, deleteService);

module.exports = router;
