function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
}

function ensureNumber(value) {
    const parsed = typeof value === 'string' ? parseFloat(value) : value;
    return Number.isFinite(parsed) ? parsed : null;
}

module.exports = {
    isFiniteNumber,
    ensureNumber
};

