class RequestsManager {
    constructor() {
        this.currentUser = null;
        this.contactFilter = 'all';
        this.tastingFilter = 'all';
        this.ordersFilter = 'all';
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupEventListeners();

        // Загружаем данные только если пользователь авторизован и имеет права
        if (this.currentUser && (this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin')) {
            await this.loadContactRequests();
            await this.loadTastingRequests();
            await this.loadOrders();
        }
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current', {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            if (response.ok) {
                this.currentUser = await response.json();
                this.updateUI();

                if (this.currentUser.role_name !== 'manager' && this.currentUser.role_name !== 'admin') {
                    window.location.href = '/';
                    return;
                }
            } else {
                window.location.href = '/login';
            }
        } catch (error) {
            console.error('Ошибка проверки авторизации:', error);
            window.location.href = '/login';
        }
    }

    updateUI() {
        const authSection = document.getElementById('authSection');
        const userSection = document.getElementById('userSection');
        const managerElements = document.querySelectorAll('.manager-only');

        if (this.currentUser) {
            if (authSection) authSection.style.display = 'none';
            if (userSection) userSection.style.display = 'block';

            const userName = document.getElementById('userName');
            if (userName) {
                userName.textContent = this.currentUser.first_name || this.currentUser.username;
            }

            if (this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin') {
                managerElements.forEach(el => el.style.display = 'block');
            }
        } else {
            if (authSection) authSection.style.display = 'block';
            if (userSection) userSection.style.display = 'none';
            managerElements.forEach(el => el.style.display = 'none');
        }
    }

    setupEventListeners() {
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.loadContactRequests();
            this.loadTastingRequests();
            this.loadOrders();
        });

        // Фильтры для обращений
        document.querySelectorAll('[data-filter]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.contactFilter = e.target.dataset.filter;
                this.loadContactRequests();
            });
        });

        // Фильтры для дегустаций
        document.querySelectorAll('[data-filter-td]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('[data-filter-td]').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.tastingFilter = e.target.dataset.filterTd;
                this.loadTastingRequests();
            });
        });

        // Фильтры для заказов (только в секции заказов)
        document.querySelectorAll('#orders-requests [data-filter]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('#orders-requests [data-filter]').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.ordersFilter = e.target.dataset.filter;
                this.loadOrders();
            });
        });
    }

    async loadContactRequests() {
        try {
            const url = this.contactFilter === 'all'
                ? '/api/contacts/requests'
                : `/api/contacts/requests?status=${this.contactFilter}`;

            const response = await fetch(url, {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) {
                throw new Error('Не удалось загрузить обращения');
            }

            const requests = await response.json();
            this.renderContactRequests(requests);
            document.getElementById('contactCount').textContent = requests.length;
        } catch (error) {
            console.error('Ошибка загрузки обращений:', error);
            document.getElementById('contactRequestsList').innerHTML =
                '<div class="alert alert-danger">Ошибка загрузки обращений</div>';
        }
    }

    renderContactRequests(requests) {
        const container = document.getElementById('contactRequestsList');

        if (requests.length === 0) {
            container.innerHTML = '<p class="text-muted text-center py-4">Нет обращений</p>';
            return;
        }

        container.innerHTML = requests.map(request => `
            <div class="request-item border rounded p-3 mb-3">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <div>
                        <h6 class="mb-1">${this.escapeHtml(request.subject || 'Без темы')}</h6>
                        <div class="small text-muted">
                            <i class="bi bi-person"></i> ${this.escapeHtml(request.name || 'Не указано')}
                            ${request.email ? ` • <i class="bi bi-envelope"></i> ${this.escapeHtml(request.email)}` : ''}
                            ${request.phone ? ` • <i class="bi bi-telephone"></i> ${this.escapeHtml(request.phone)}` : ''}
                        </div>
                        <div class="small text-muted mt-1">
                            <i class="bi bi-clock"></i> ${this.formatDateTime(request.created_at)}
                        </div>
                    </div>
                    <div class="text-end">
                        <span class="badge bg-${this.getStatusColor(request.status)} mb-2">${this.getStatusLabel(request.status)}</span>
                        <select class="form-select form-select-sm status-select" data-request-id="${request.id}" data-type="contact">
                            <option value="new" ${request.status === 'new' ? 'selected' : ''}>Новое</option>
                            <option value="in_progress" ${request.status === 'in_progress' ? 'selected' : ''}>В работе</option>
                            <option value="resolved" ${request.status === 'resolved' ? 'selected' : ''}>Решено</option>
                        </select>
                    </div>
                </div>
                <div class="message-content bg-light p-2 rounded">
                    ${this.escapeHtml(request.message)}
                </div>
            </div>
        `).join('');

        // Обработчики изменения статуса
        container.querySelectorAll('.status-select').forEach(select => {
            select.addEventListener('change', (e) => {
                const requestId = e.target.dataset.requestId;
                const status = e.target.value;
                this.updateContactRequestStatus(requestId, status);
            });
        });
    }

    async loadTastingRequests() {
        try {
            const response = await fetch('/api/contacts/tastings', {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            if (!response.ok) {
                throw new Error('Не удалось загрузить заявки на тест-драйв');
            }

            let requests = await response.json();

            if (this.tastingFilter !== 'all') {
                requests = requests.filter(r => r.status === this.tastingFilter);
            }

            this.renderTastingRequests(requests);
            document.getElementById('testdriveCount').textContent = requests.length;
        } catch (error) {
            console.error('Ошибка загрузки заявок на дегустацию:', error);
            document.getElementById('testDriveRequestsList').innerHTML =
                '<div class="alert alert-danger">Ошибка загрузки заявок на дегустацию</div>';
        }
    }

    renderTastingRequests(requests) {
        const container = document.getElementById('testDriveRequestsList');

        if (requests.length === 0) {
            container.innerHTML = '<p class="text-muted text-center py-4">Нет заявок на дегустацию</p>';
            return;
        }

        container.innerHTML = requests.map(request => `
            <div class="request-item border rounded p-3 mb-3">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <div>
                        <h6 class="mb-1">
                            ${request.restaurant_name ? `${this.escapeHtml(request.restaurant_name)} • ` : ''}
                            ${request.dish_name ? this.escapeHtml(request.dish_name) : `Блюдо ID: ${request.menu_item_id}`}
                        </h6>
                        <div class="small text-muted">
                            <i class="bi bi-person"></i> ${this.escapeHtml(request.first_name || request.name || 'Не указано')} ${this.escapeHtml(request.last_name || '')}
                            ${request.email ? ` • <i class="bi bi-envelope"></i> ${this.escapeHtml(request.email)}` : ''}
                            ${request.phone ? ` • <i class="bi bi-telephone"></i> ${this.escapeHtml(request.phone)}` : ''}
                        </div>
                        <div class="small text-muted mt-1">
                            <i class="bi bi-calendar"></i> ${this.formatDate(request.preferred_date)} в ${request.preferred_time || 'не указано'}
                            <br>
                            <i class="bi bi-clock"></i> Создано: ${this.formatDateTime(request.created_at)}
                        </div>
                    </div>
                    <div class="text-end">
                        <span class="badge bg-${this.getTastingStatusColor(request.status)} mb-2">${this.getTastingStatusLabel(request.status)}</span>
                        <select class="form-select form-select-sm status-select" data-request-id="${request.id}" data-type="testdrive">
                            <option value="pending" ${request.status === 'pending' ? 'selected' : ''}>Ожидает</option>
                            <option value="confirmed" ${request.status === 'confirmed' ? 'selected' : ''}>Подтверждена</option>
                            <option value="completed" ${request.status === 'completed' ? 'selected' : ''}>Завершена</option>
                            <option value="cancelled" ${request.status === 'cancelled' ? 'selected' : ''}>Отменена</option>
                        </select>
                    </div>
                </div>
                ${request.comments ? `
                    <div class="message-content bg-light p-2 rounded mt-2">
                        <strong>Комментарий:</strong> ${this.escapeHtml(request.comments)}
                    </div>
                ` : ''}
            </div>
        `).join('');

        // Обработчики изменения статуса
        container.querySelectorAll('.status-select').forEach(select => {
            select.addEventListener('change', (e) => {
                const requestId = e.target.dataset.requestId;
                const status = e.target.value;
                this.updateTastingRequestStatus(requestId, status);
            });
        });
    }

    async updateContactRequestStatus(requestId, status) {
        try {
            const response = await fetch(`/api/contacts/requests/${requestId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });

            if (!response.ok) {
                throw new Error('Не удалось обновить статус');
            }

            this.showSuccess('Статус обращения обновлен');
            this.loadContactRequests();
        } catch (error) {
            console.error('Ошибка обновления статуса:', error);
            this.showError('Ошибка обновления статуса');
        }
    }

    async updateTastingRequestStatus(requestId, status) {
        try {
            const response = await fetch(`/api/contacts/tastings/${requestId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
            });

            if (!response.ok) {
                throw new Error('Не удалось обновить статус');
            }

            this.showSuccess('Статус заявки на дегустацию обновлён');
            this.loadTastingRequests();
        } catch (error) {
            console.error('Ошибка обновления статуса дегустации:', error);
            this.showError('Ошибка обновления статуса дегустации');
        }
    }

    getStatusColor(status) {
        switch (status) {
            case 'new': return 'warning';
            case 'in_progress': return 'info';
            case 'resolved': return 'success';
            default: return 'secondary';
        }
    }

    getStatusLabel(status) {
        switch (status) {
            case 'new': return 'Новое';
            case 'in_progress': return 'В работе';
            case 'resolved': return 'Решено';
            default: return status;
        }
    }

    getTastingStatusColor(status) {
        switch (status) {
            case 'pending': return 'warning';
            case 'confirmed': return 'info';
            case 'completed': return 'success';
            case 'cancelled': return 'secondary';
            default: return 'secondary';
        }
    }

    getTastingStatusLabel(status) {
        switch (status) {
            case 'pending': return 'Ожидает';
            case 'confirmed': return 'Подтверждена';
            case 'completed': return 'Завершена';
            case 'cancelled': return 'Отменена';
            default: return status;
        }
    }

    formatDate(dateString) {
        if (!dateString) return 'Не указано';
        return new Date(dateString).toLocaleDateString('ru-RU');
    }

    formatDateTime(dateString) {
        if (!dateString) return 'Не указано';
        return new Date(dateString).toLocaleString('ru-RU');
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showSuccess(message) {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, 'success');
        } else {
            alert('Успех: ' + message);
        }
    }

    showError(message) {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, 'error');
        } else {
            alert('Ошибка: ' + message);
        }
    }

    async loadOrders() {
        // Проверяем, что пользователь авторизован и имеет права менеджера/админа
        if (!this.currentUser || (this.currentUser.role_name !== 'manager' && this.currentUser.role_name !== 'admin')) {
            const container = document.getElementById('ordersList');
            if (container) {
                container.innerHTML = '<div class="alert alert-warning">Недостаточно прав для просмотра заказов</div>';
            }
            return;
        }

        try {
            const url = this.ordersFilter === 'all'
                ? '/api/orders'
                : `/api/orders?status=${this.ordersFilter}`;

            const response = await fetch(url, {
                method: 'GET',
                credentials: 'include',
                headers: {
                    'Content-Type': 'application/json'
                }
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ error: 'Неизвестная ошибка' }));
                console.error('Ошибка загрузки заказов:', response.status, errorData);

                if (response.status === 403) {
                    throw new Error('Недостаточно прав для просмотра заказов. Убедитесь, что вы вошли как менеджер или администратор.');
                } else if (response.status === 401) {
                    throw new Error('Необходимо войти в систему');
                } else {
                    throw new Error(errorData.error || 'Не удалось загрузить заказы');
                }
            }

            const orders = await response.json();

            if (!Array.isArray(orders)) {
                console.error('Ожидался массив заказов, получено:', orders);
                throw new Error('Некорректный формат данных');
            }

            this.renderOrders(orders);
            const countEl = document.getElementById('ordersCount');
            if (countEl) {
                countEl.textContent = orders.length;
            }
        } catch (error) {
            console.error('Ошибка загрузки заказов:', error);
            const container = document.getElementById('ordersList');
            if (container) {
                container.innerHTML = `<div class="alert alert-danger">
                    <strong>Ошибка загрузки заказов:</strong><br>
                    ${error.message || 'Не удалось загрузить заказы. Проверьте подключение к интернету и попробуйте обновить страницу.'}
                    <br><br>
                    <button class="btn btn-sm btn-primary" onclick="requestsManager.loadOrders()">Попробовать снова</button>
                </div>`;
            }
        }
    }

    renderOrders(orders) {
        const container = document.getElementById('ordersList');
        if (!container) return;

        if (!orders || orders.length === 0) {
            container.innerHTML = '<div class="alert alert-info">Заказов пока нет</div>';
            return;
        }

        container.innerHTML = orders.map(order => {
            const statusBadge = this.getOrderStatusBadge(order.status);
            const orderDate = order.order_date || order.created_at;
            const formattedDate = orderDate ? new Date(orderDate).toLocaleString('ru-RU') : '—';
            const customerRawName = order.customer_name || `${order.first_name || ''} ${order.last_name || ''}`.trim() || 'Клиент FoodExpress';
            const customerName = this.escapeHtml(customerRawName);
            const customerPhone = this.escapeHtml(order.customer_phone || '—');
            const customerEmail = this.escapeHtml(order.customer_email || order.email || '—');

            return `
                <div class="card mb-3">
                    <div class="card-header d-flex justify-content-between align-items-center">
                        <div>
                            <strong>Заказ #${order.id}</strong>
                            <span class="badge ${statusBadge.class} ms-2">${statusBadge.text}</span>
                        </div>
                        <small class="text-muted">${formattedDate}</small>
                    </div>
                    <div class="card-body">
                        <div class="row gy-3">
                            <div class="col-md-4">
                                <h6>Блюдо</h6>
                                <p class="mb-1"><strong>${this.escapeHtml(order.dish_name || 'Уточняется')}</strong></p>
                                <p class="text-muted small mb-1">${this.escapeHtml(order.restaurant_name || 'Ресторан не указан')}</p>
                                <p class="text-muted small mb-0">${this.escapeHtml(order.category || 'Категория')}, ${this.escapeHtml(order.cuisine_type || 'Кухня')}</p>
                            </div>
                            <div class="col-md-4">
                                <h6>Клиент</h6>
                                <p class="mb-1"><strong>${customerName}</strong></p>
                                <p class="text-muted small mb-1">📞 ${customerPhone}</p>
                                <p class="text-muted small mb-0">✉️ ${customerEmail}</p>
                            </div>
                            <div class="col-md-4">
                                <h6>Доставка</h6>
                                <p class="mb-1"><strong>Количество:</strong> ${order.quantity || 1} порц.</p>
                                <p class="mb-1"><strong>Окно доставки:</strong> ${order.delivery_slot || 'не указано'}</p>
                                ${order.delivery_address ? `<p class="mb-1"><strong>Адрес:</strong> ${this.escapeHtml(order.delivery_address)}</p>` : ''}
                                <p class="mb-0"><strong>Оплата:</strong> ${this.translatePaymentMethod(order.payment_method)}</p>
                            </div>
                        </div>
                        <hr>
                        <div class="d-flex flex-wrap justify-content-between align-items-center gap-3">
                            <div>
                                <p class="mb-0 text-muted small">Комментарий клиента</p>
                                <p class="mb-0">${order.comments ? this.escapeHtml(order.comments) : '—'}</p>
                            </div>
                            <div class="text-end">
                                <span class="text-muted small d-block">Итоговая сумма</span>
                                <span class="h5 text-primary mb-0">${this.formatPrice(order.total_amount)}</span>
                            </div>
                        </div>
                        ${order.status === 'pending' ? `
                            <hr>
                            <div class="d-flex gap-2 flex-wrap">
                                <button class="btn btn-success btn-sm" onclick="requestsManager.approveOrder(${order.id})">
                                    <i class="bi bi-check-circle"></i> Подтвердить
                                </button>
                                <button class="btn btn-danger btn-sm" onclick="requestsManager.rejectOrder(${order.id})">
                                    <i class="bi bi-x-circle"></i> Отклонить
                                </button>
                            </div>
                        ` : order.status === 'approved' ? `
                            <hr>
                            <div class="d-flex gap-2">
                                <button class="btn btn-primary btn-sm" onclick="requestsManager.completeOrder(${order.id})">
                                    <i class="bi bi-check2-all"></i> Отметить доставку
                                </button>
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    async approveOrder(orderId) {
        if (!confirm('Вы уверены, что хотите одобрить этот заказ?')) {
            return;
        }

        try {
            const response = await fetch(`/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: 'approved' })
            });

            if (!response.ok) {
                throw new Error('Не удалось обновить статус заказа');
            }

            this.showSuccess('Заказ одобрен');
            await this.loadOrders();
        } catch (error) {
            console.error('Ошибка одобрения заказа:', error);
            this.showError('Ошибка при одобрении заказа');
        }
    }

    async rejectOrder(orderId) {
        if (!confirm('Вы уверены, что хотите отклонить этот заказ? Клиент получит уведомление.')) {
            return;
        }

        try {
            const response = await fetch(`/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: 'rejected' })
            });

            if (!response.ok) {
                throw new Error('Не удалось обновить статус заказа');
            }

            this.showSuccess('Заказ отклонён и клиенту отправлено уведомление.');
            await this.loadOrders();
        } catch (error) {
            console.error('Ошибка отклонения заказа:', error);
            this.showError('Ошибка при отклонении заказа');
        }
    }

    async completeOrder(orderId) {
        if (!confirm('Вы уверены, что хотите завершить этот заказ? Заказ будет помечен как выполненный.')) {
            return;
        }

        try {
            const response = await fetch(`/api/orders/${orderId}/status`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: 'completed' })
            });

            if (!response.ok) {
                throw new Error('Не удалось обновить статус заказа');
            }

            this.showSuccess('Заказ успешно завершен');
            await this.loadOrders();
        } catch (error) {
            console.error('Ошибка завершения заказа:', error);
            this.showError('Ошибка при завершении заказа');
        }
    }

    getOrderStatusBadge(status) {
        const badges = {
            'pending': { class: 'bg-warning', text: 'В обработке' },
            'approved': { class: 'bg-info', text: 'Подтверждён' },
            'rejected': { class: 'bg-danger', text: 'Отклонён' },
            'completed': { class: 'bg-success', text: 'Доставлен' }
        };
        return badges[status] || { class: 'bg-secondary', text: status };
    }


    translatePaymentMethod(method) {
        const translations = {
            'cash': 'Наличными курьеру',
            'card': 'Банковская карта',
            'apple-pay': 'Apple Pay',
            'google-pay': 'Google Pay',
            'corporate': 'Корпоративный счёт'
        };
        return translations[method] || method;
    }

    formatPrice(price) {
        return new Intl.NumberFormat('be-BY', {
            style: 'currency',
            currency: 'BYN',
            minimumFractionDigits: 2
        }).format(price);
    }
}

// Глобальные функции
async function logout() {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = '/';
    } catch (error) {
        console.error('Ошибка выхода:', error);
    }
}

// Инициализация
const requestsManager = new RequestsManager();

