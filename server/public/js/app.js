// Глобальные функции для навигации и аутентификации
class App {
    constructor() {
        this.currentUser = null;
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupGlobalListeners();
        this.setupScrollAnimations();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                this.updateNavigation();
            }
        } catch (error) {
            console.log('Пользователь не авторизован');
        }
    }

    setupGlobalListeners() {
        // Обработка выхода
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-logout]')) {
                e.preventDefault();
                this.logout();
            }
        });

        // Отображение уведомлений
        this.setupNotifications();
    }

    updateNavigation() {
        const authSection = document.getElementById('authSection');
        const authSectionRegister = document.getElementById('authSectionRegister');
        const userSection = document.getElementById('userSection');
        const userSectionLogout = document.getElementById('userSectionLogout');
        const managerElements = document.querySelectorAll('.manager-only');
        const adminElements = document.querySelectorAll('.admin-only');

        if (this.currentUser) {
            if (authSection) authSection.style.display = 'none';
            if (authSectionRegister) authSectionRegister.style.display = 'none';
            if (userSection) userSection.style.display = 'block';
            if (userSectionLogout) userSectionLogout.style.display = 'block';
            
            const userName = document.getElementById('userName');
            if (userName) {
                const name = this.currentUser.first_name || this.currentUser.username;
                userName.innerHTML = `<a href="/profile" class="text-light text-decoration-none">${name}</a>`;
            }

            // Показать/скрыть элементы для менеджеров и администраторов
            if (this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin') {
                managerElements.forEach(el => {
                    if (el.tagName === 'LI' || el.tagName === 'A') {
                        el.style.display = 'block';
                    }
                });
            }
            if (this.currentUser.role_name === 'admin') {
                adminElements.forEach(el => {
                    if (el.tagName === 'LI' || el.tagName === 'A') {
                        el.style.display = 'block';
                    }
                });
            }
        } else {
            if (authSection) authSection.style.display = 'block';
            if (authSectionRegister) authSectionRegister.style.display = 'block';
            if (userSection) userSection.style.display = 'none';
            if (userSectionLogout) userSectionLogout.style.display = 'none';
            managerElements.forEach(el => {
                if (el.tagName === 'LI' || el.tagName === 'A') {
                    el.style.display = 'none';
                }
            });
            adminElements.forEach(el => {
                if (el.tagName === 'LI' || el.tagName === 'A') {
                    el.style.display = 'none';
                }
            });
        }
    }

    async logout() {
        try {
            const response = await fetch('/api/auth/logout', { method: 'POST' });
            if (response.ok) {
                this.currentUser = null;
                this.updateNavigation();
                window.location.href = '/';
            }
        } catch (error) {
            console.error('Ошибка выхода:', error);
            this.showNotification('Ошибка при выходе', 'error');
        }
    }

    setupNotifications() {
        window.showNotification = (message, type = 'info') => {
            const notification = document.createElement('div');
            notification.className = `notification ${type}`;
            notification.innerHTML = `
                <div class="d-flex justify-content-between align-items-center">
                    <span>${message}</span>
                    <button type="button" class="btn-close" onclick="this.parentElement.parentElement.remove()"></button>
                </div>
            `;
            
            document.body.appendChild(notification);
            
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
            }, 5000);
        };
    }

    // Вспомогательные функции
    formatPrice(price) {
        return new Intl.NumberFormat('be-BY', {
            style: 'currency',
            currency: 'BYN',
            minimumFractionDigits: 2
        }).format(price);
    }

    formatDate(dateString) {
        return new Date(dateString).toLocaleDateString('be-BY');
    }

    formatDateTime(dateString) {
        return new Date(dateString).toLocaleString('be-BY');
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    setupScrollAnimations() {
        // Задержка для предотвращения дергания при загрузке
        setTimeout(() => {
            const defaultSelectors = ['section', '.card', '.stat-card', '.service-card', '.credit-card', '.staff-member', '.reveal-auto'];
            defaultSelectors.forEach((selector) => {
                document.querySelectorAll(selector).forEach((element) => {
                    if (!element.dataset.animate || element.dataset.animate !== 'false') {
                        element.classList.add('reveal-on-scroll');
                    }
                });
            });

            const animatedBlocks = document.querySelectorAll('.reveal-on-scroll');
            if (!('IntersectionObserver' in window) || animatedBlocks.length === 0) {
                animatedBlocks.forEach(el => el.classList.add('is-visible'));
                return;
            }

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    // Используем requestAnimationFrame для плавной анимации
                    requestAnimationFrame(() => {
                        entry.target.classList.add('is-visible');
                    });
                    observer.unobserve(entry.target);
                }
            });
        }, { 
            threshold: 0.1,
            rootMargin: '50px'
        });

            animatedBlocks.forEach(el => observer.observe(el));
        }, 100); // Небольшая задержка для предотвращения дергания
    }
}

// Инициализация глобального приложения
const app = new App();
window.app = app; // Делаем доступным глобально

// Глобальные служебные функции
window.formatPrice = app.formatPrice.bind(app);
window.formatDate = app.formatDate.bind(app);
window.formatDateTime = app.formatDateTime.bind(app);
window.debounce = app.debounce;