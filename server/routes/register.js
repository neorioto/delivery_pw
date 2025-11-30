const express = require('express');
const router = express.Router();
const path = require('path');

// Отдача HTML страницы регистрации
router.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../register.html'));
});

module.exports = router;