// Система переключения темы
class ThemeManager {
    constructor() {
        this.theme = localStorage.getItem('theme') || 'light';
        // Применяем тему сразу, до загрузки DOM
        this.applyThemeImmediate();
    }

    init() {
        // Обновляем иконку кнопки после загрузки DOM
        this.updateToggleIcon();
        this.setupThemeToggle();
    }

    applyThemeImmediate() {
        // Применяем тему сразу, без анимации
        document.documentElement.setAttribute('data-theme', this.theme);
        localStorage.setItem('theme', this.theme);
    }

    applyTheme(theme) {
        this.theme = theme;
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('theme', theme);
        this.updateToggleIcon();
    }

    updateToggleIcon() {
        const toggleBtn = document.getElementById('themeToggle');
        if (toggleBtn) {
            const icon = toggleBtn.querySelector('i');
            if (icon) {
                icon.className = this.theme === 'dark' ? 'bi bi-sun-fill' : 'bi bi-moon-fill';
            }
        }
    }

    toggleTheme() {
        const newTheme = this.theme === 'light' ? 'dark' : 'light';
        this.applyTheme(newTheme);
    }

    setupThemeToggle() {
        document.addEventListener('click', (e) => {
            if (e.target.closest('#themeToggle')) {
                e.preventDefault();
                this.toggleTheme();
            }
        });
    }
}

// Применяем тему сразу при загрузке скрипта
(function() {
    const theme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
})();

// Инициализация менеджера темы после загрузки DOM
const themeManager = new ThemeManager();
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => themeManager.init());
} else {
    themeManager.init();
}

