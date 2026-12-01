const express = require('express');
const { getPublicSummaryController } = require('../controllers/publicData.controller');

const router = express.Router();
router.get('/summary', getPublicSummaryController);

module.exports = router;
