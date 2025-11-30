const isAuthenticated = (req, res, next) => {
    if (req.isAuthenticated()) {
        return next();
    }
    res.status(401).json({ error: 'Не авторизован' });
};

const isManager = (req, res, next) => {
    if (req.isAuthenticated() && (req.user.role_name === 'manager' || req.user.role_name === 'admin')) {
        return next();
    }
    res.status(403).json({ error: 'Доступ запрещен. Требуются права менеджера или администратора.' });
};

const isAdmin = (req, res, next) => {
    if (req.isAuthenticated() && req.user.role_name === 'admin') {
        return next();
    }
    res.status(403).json({ error: 'Доступ запрещен. Требуются права администратора.' });
};

const isClient = (req, res, next) => {
    if (req.isAuthenticated() && req.user.role_name === 'client') {
        return next();
    }
    res.status(403).json({ error: 'Доступ запрещен. Требуются права клиента.' });
};

module.exports = {
    isAuthenticated,
    isManager,
    isAdmin,
    isClient
};