class ProfileManager {
    constructor() {
        this.currentUser = null;
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupEventListeners();
        await this.loadProfile();
        await this.loadOrders();
        await this.loadCateringRequests();
        await this.loadTastings();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                // Все роли могут заходить в личный кабинет
            } else {
                window.location.href = '/login';
            }
        } catch (error) {
            console.error('Ошибка проверки авторизации:', error);
            window.location.href = '/login';
        }
    }

    setupEventListeners() {
        // Переключение вкладок
        document.querySelectorAll('[data-tab]').forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();
                const tabName = tab.getAttribute('data-tab');
                this.switchTab(tabName);
            });
        });

        // Форма профиля
        document.getElementById('profileForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveProfile();
        });

        // Переключатель темы
        const themeSwitch = document.getElementById('themeSwitch');
        if (themeSwitch) {
            const currentTheme = localStorage.getItem('theme') || 'light';
            themeSwitch.checked = currentTheme === 'dark';
            themeSwitch.addEventListener('change', (e) => {
                const theme = e.target.checked ? 'dark' : 'light';
                if (window.themeManager) {
                    window.themeManager.applyTheme(theme);
                } else {
                    localStorage.setItem('theme', theme);
                    document.documentElement.setAttribute('data-theme', theme);
                }
            });
        }

        // Удаление аккаунта
        document.getElementById('deleteAccountBtn').addEventListener('click', () => {
            if (confirm('Вы уверены, что хотите удалить свой аккаунт? Это действие нельзя отменить.')) {
                this.deleteAccount();
            }
        });
    }

    switchTab(tabName) {
        // Обновляем активные классы
        document.querySelectorAll('[data-tab]').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Показываем нужную вкладку
        document.querySelectorAll('.tab-content').forEach(content => {
            content.style.display = 'none';
        });
        document.getElementById(`tab-${tabName}`).style.display = 'block';
    }

    async loadProfile() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                const user = await response.json();
                this.currentUser = user;

                // Заполняем информацию в боковой панели
                document.getElementById('profileName').textContent = 
                    `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
                document.getElementById('profileEmail').textContent = user.email || '';
                document.getElementById('profileRole').textContent = 
                    user.role_name === 'admin' ? 'Администратор' :
                    user.role_name === 'manager' ? 'Менеджер' : 'Клиент';

                // Заполняем форму
                document.getElementById('firstName').value = user.first_name || '';
                document.getElementById('lastName').value = user.last_name || '';
                document.getElementById('email').value = user.email || '';
                document.getElementById('phone').value = user.phone || '';
            }
        } catch (error) {
            console.error('Ошибка загрузки профиля:', error);
            this.showError('Ошибка загрузки профиля');
        }
    }

    async saveProfile() {
        try {
            const formData = {
                first_name: document.getElementById('firstName').value,
                last_name: document.getElementById('lastName').value,
                email: document.getElementById('email').value,
                phone: document.getElementById('phone').value
            };

            const response = await fetch('/api/auth/profile', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                this.showSuccess('Профиль успешно обновлен');
                await this.loadProfile();
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Ошибка обновления профиля');
            }
        } catch (error) {
            console.error('Ошибка сохранения профиля:', error);
            this.showError(error.message || 'Ошибка сохранения профиля');
        }
    }

    async loadOrders() {
        try {
            const response = await fetch('/api/orders/me');
            if (response.ok) {
                const orders = await response.json();
                this.renderOrders(orders);
            } else {
                throw new Error('Ошибка загрузки заказов');
            }
        } catch (error) {
            console.error('Ошибка загрузки заказов:', error);
            document.getElementById('ordersList').innerHTML = 
                '<div class="alert alert-danger">Ошибка загрузки заказов</div>';
        }
    }

    renderOrders(orders) {
        const container = document.getElementById('ordersList');
        if (!orders || orders.length === 0) {
            container.innerHTML = '<div class="alert alert-info">У вас пока нет заказов</div>';
            return;
        }

        container.innerHTML = orders.map(order => {
            const statusBadge = this.getOrderStatusBadge(order.status);
            const orderDate = new Date(order.order_date || order.created_at).toLocaleDateString('ru-RU');
            const customerRawName = order.customer_name || `${order.first_name || ''} ${order.last_name || ''}`.trim() || 'Клиент FoodExpress';
            const customerName = this.escapeHtml(customerRawName);
            const customerPhone = this.escapeHtml(order.customer_phone || '—');
            const customerEmail = this.escapeHtml(order.customer_email || order.email || '—');

            return `
                <div class="card mb-3">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                            <div>
                                <p class="text-muted small mb-1">Заказ #${order.id}</p>
                                <h6 class="mb-1">${this.escapeHtml(order.dish_name || 'Блюдо')}</h6>
                                <p class="text-muted small mb-0">${this.escapeHtml(order.restaurant_name || 'Ресторан FoodExpress')} • ${this.escapeHtml(order.category || 'Категория')}</p>
                                <p class="text-muted small mb-0">Дата оформления: ${orderDate}</p>
                                <p class="text-muted small mb-0">Количество: ${order.quantity || 1}, окно доставки: ${order.delivery_slot || 'не указано'}</p>
                                <p class="text-muted small mb-0">Клиент: ${customerName}</p>
                                <p class="text-muted small mb-0">📞 ${customerPhone} • ✉️ ${customerEmail}</p>
                            </div>
                            <div class="text-end">
                                <span class="badge ${statusBadge.class}">${statusBadge.text}</span>
                                <p class="h5 text-primary mb-0 mt-2">${this.formatPrice(order.total_amount)}</p>
                                <p class="text-muted small mb-0">${this.translatePaymentMethod(order.payment_method)}</p>
                            </div>
                        </div>
                        ${order.delivery_address ? `<hr><p class="small mb-0"><strong>Адрес доставки:</strong> ${this.escapeHtml(order.delivery_address)}</p>` : ''}
                        ${order.comments ? `<p class="small mb-0"><strong>Комментарий:</strong> ${this.escapeHtml(order.comments)}</p>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    async loadCateringRequests() {
        try {
            const response = await fetch('/api/service/my');
            if (response.ok) {
                const requests = await response.json();
                this.renderCateringRequests(requests);
            } else {
                throw new Error('Ошибка загрузки заявок');
            }
        } catch (error) {
            console.error('Ошибка загрузки сервисных заявок:', error);
            document.getElementById('serviceRequestsList').innerHTML = 
                '<div class="alert alert-danger">Ошибка загрузки заявок</div>';
        }
    }

    renderCateringRequests(requests) {
        const container = document.getElementById('serviceRequestsList');
        if (!requests || requests.length === 0) {
            container.innerHTML = '<div class="alert alert-info">У вас пока нет заявок на кейтеринг</div>';
            return;
        }

        container.innerHTML = requests.map(request => {
            const statusBadge = this.getServiceStatusBadge(request.status);
            const requestDate = new Date(request.request_date || request.created_at).toLocaleDateString('ru-RU');
            
            return `
                <div class="card mb-3">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                            <div>
                                <h6>${this.getServiceTypeLabel(request.service_type)}</h6>
                                <p class="text-muted small mb-1">Заявка #${request.id}</p>
                                <p class="text-muted small mb-0">Дата: ${requestDate}</p>
                                <p class="text-muted small mb-0">Гостей: ${request.guest_count || '—'}, событие: ${this.escapeHtml(request.event_type || '—')}</p>
                                ${request.preferred_date ? `<p class="text-muted small mb-0">Планируемая дата: ${new Date(request.preferred_date).toLocaleDateString('ru-RU')} ${request.preferred_time || ''}</p>` : ''}
                            </div>
                            <span class="badge ${statusBadge.class}">${statusBadge.text}</span>
                        </div>
                        ${request.menu_preferences ? `<hr><p class="small mb-0"><strong>Пожелания к меню:</strong> ${this.escapeHtml(request.menu_preferences)}</p>` : ''}
                        ${request.comments ? `<p class="small mb-0"><strong>Комментарий:</strong> ${this.escapeHtml(request.comments)}</p>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    async loadTastings() {
        try {
            const response = await fetch('/api/contacts/tastings/my');
            if (response.ok) {
                const tastings = await response.json();
                this.renderTastings(tastings);
            } else {
                throw new Error('Ошибка загрузки заявок на дегустацию');
            }
        } catch (error) {
            console.error('Ошибка загрузки заявок на дегустацию:', error);
            document.getElementById('testDriveList').innerHTML = 
                '<div class="alert alert-danger">Ошибка загрузки заявок</div>';
        }
    }

    renderTastings(tastings) {
        const container = document.getElementById('testDriveList');
        if (!tastings || tastings.length === 0) {
            container.innerHTML = '<div class="alert alert-info">У вас пока нет заявок на дегустацию</div>';
            return;
        }

        container.innerHTML = tastings.map(tasting => {
            const statusBadge = this.getTastingStatusBadge(tasting.status);
            const requestDate = new Date(tasting.request_date || tasting.created_at).toLocaleDateString('ru-RU');
            
            return `
                <div class="card mb-3">
                    <div class="card-body">
                        <div class="d-flex justify-content-between align-items-start">
                            <div>
                                <h6>${this.escapeHtml(tasting.dish_name || 'Блюдо')}</h6>
                                <p class="text-muted small mb-1">${this.escapeHtml(tasting.restaurant_name || 'Ресторан не указан')}</p>
                                <p class="text-muted small mb-1">Заявка #${tasting.id}</p>
                                <p class="text-muted small mb-0">Дата заявки: ${requestDate}</p>
                                <p class="text-muted small mb-0">Предпочитаемое время: ${tasting.preferred_date || '—'} ${tasting.preferred_time || ''}</p>
                            </div>
                            <span class="badge ${statusBadge.class}">${statusBadge.text}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }

    getOrderStatusBadge(status) {
        const badges = {
            'pending': { class: 'bg-warning', text: 'В обработке' },
            'approved': { class: 'bg-info', text: 'Подтверждён' },
            'completed': { class: 'bg-success', text: 'Доставлен' },
            'rejected': { class: 'bg-danger', text: 'Отклонён' }
        };
        return badges[status] || { class: 'bg-secondary', text: status };
    }

    getServiceStatusBadge(status) {
        const badges = {
            'new': { class: 'bg-warning', text: 'Новая' },
            'pending': { class: 'bg-warning', text: 'Новая' },
            'scheduled': { class: 'bg-info', text: 'Подтверждена' },
            'in_progress': { class: 'bg-info', text: 'В подготовке' },
            'completed': { class: 'bg-success', text: 'Проведена' },
            'cancelled': { class: 'bg-danger', text: 'Отменена' }
        };
        return badges[status] || { class: 'bg-secondary', text: status };
    }

    getServiceTypeLabel(value) {
        const map = {
            breakfast: 'Бизнес-завтрак',
            lunch: 'Комплексный обед',
            dinner: 'Вечернее меню',
            cocktail: 'Фуршет/коктейль',
            tasting: 'Дегустация меню',
            coffee_break: 'Кофе-брейк',
            buffet: 'Шведский стол',
            other: 'Индивидуальный формат'
        };
        return map[value] || value || 'Формат не указан';
    }

    getTastingStatusBadge(status) {
        const badges = {
            'pending': { class: 'bg-warning', text: 'Ожидает' },
            'confirmed': { class: 'bg-info', text: 'Подтверждена' },
            'completed': { class: 'bg-success', text: 'Проведена' },
            'cancelled': { class: 'bg-danger', text: 'Отменена' }
        };
        return badges[status] || { class: 'bg-secondary', text: status };
    }

    formatPrice(price) {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'BYN',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(price);
    }

    escapeHtml(text = '') {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    async deleteAccount() {
        try {
            const response = await fetch('/api/auth/profile', {
                method: 'DELETE'
            });

            if (response.ok) {
                alert('Ваш аккаунт будет удален. Вы будете перенаправлены на главную страницу.');
                window.location.href = '/';
            } else {
                throw new Error('Ошибка удаления аккаунта');
            }
        } catch (error) {
            console.error('Ошибка удаления аккаунта:', error);
            this.showError('Ошибка удаления аккаунта');
        }
    }

    showSuccess(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-success alert-dismissible fade show';
        alert.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        document.querySelector('main.container').prepend(alert);
        setTimeout(() => alert.remove(), 5000);
    }

    showError(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger alert-dismissible fade show';
        alert.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        document.querySelector('main.container').prepend(alert);
        setTimeout(() => alert.remove(), 5000);
    }
}

// Инициализация
const profileManager = new ProfileManager();

