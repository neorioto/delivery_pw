class CateringPage {
    constructor() {
        this.currentUser = null;
        this.adminListenerAttached = false;
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupEventListeners();
        this.setDefaultDate();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                this.updateUI();
                this.prefillForm();
            }
        } catch (error) {
            console.warn('Не удалось определить пользователя');
        }
    }

    setupEventListeners() {
        document.getElementById('cateringForm').addEventListener('submit', (event) => {
            event.preventDefault();
            this.submitRequest();
        });

        const dateInput = document.getElementById('cateringDate');
        dateInput.min = new Date().toISOString().split('T')[0];
        dateInput.addEventListener('change', () => this.updateAvailableSlots());

        const adminTable = document.getElementById('cateringRequestsTable');
        if (adminTable && !this.adminListenerAttached) {
            adminTable.addEventListener('change', (event) => {
                if (event.target.classList.contains('catering-status-select')) {
                    const select = event.target;
                    const requestId = select.dataset.requestId;
                    const status = select.value;
                    const previousComment = select.dataset.comment || '';
                    const comment = prompt('Комментарий для клиента (необязательно):', previousComment) || previousComment;
                    this.updateRequestStatus(requestId, status, comment);
                }
            });
            this.adminListenerAttached = true;
        }
    }

    setDefaultDate() {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        document.getElementById('cateringDate').value = tomorrow.toISOString().split('T')[0];
        this.updateAvailableSlots();
    }

    async updateAvailableSlots() {
        const date = document.getElementById('cateringDate').value;
        if (!date) return;

        const timeSelect = document.getElementById('cateringTime');
        const options = Array.from(timeSelect.options);
        options.forEach((option, idx) => {
            if (idx === 0) return;
            option.disabled = false;
            option.textContent = option.textContent.replace(' (нет слотов)', '');
        });

        try {
            const response = await fetch(`/api/service/availability?date=${date}`);
            if (!response.ok) throw new Error('Не удалось получить доступные слоты');
            const availability = await response.json();
            const maxEventsPerSlot = 2;

            availability.forEach(({ preferred_time, bookings }) => {
                const option = options.find(opt => opt.value === preferred_time);
                if (option && parseInt(bookings, 10) >= maxEventsPerSlot) {
                    option.disabled = true;
                    option.textContent += ' (нет слотов)';
                }
            });
        } catch (error) {
            console.error('Ошибка загрузки расписания:', error);
        }
    }

    collectFormData() {
        return {
            name: document.getElementById('cateringName').value.trim(),
            phone: document.getElementById('cateringPhone').value.trim(),
            company: document.getElementById('cateringCompany').value.trim(),
            eventType: document.getElementById('cateringEventType').value,
            guestCount: document.getElementById('cateringGuests').value,
            menuPreferences: document.getElementById('cateringMenu').value.trim(),
            serviceType: document.getElementById('cateringServiceType').value,
            preferredDate: document.getElementById('cateringDate').value,
            preferredTime: document.getElementById('cateringTime').value,
            comments: document.getElementById('cateringComments').value.trim(),
            emergency: document.getElementById('cateringUrgent').checked
        };
    }

    validateForm(formData) {
        if (!formData.name || formData.name.length < 3) {
            return 'Укажите контактное лицо (минимум 3 символа).';
        }

        const phonePattern = /^\+?375[\s-]?(?:\(?(17|25|29|33|44)\)?)[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/;
        if (!phonePattern.test(formData.phone)) {
            return 'Телефон должен быть в формате +375 XX XXX-XX-XX.';
        }

        const guests = parseInt(formData.guestCount, 10);
        if (Number.isNaN(guests) || guests < 1 || guests > 2000) {
            return 'Количество гостей должно быть от 1 до 2000.';
        }

        if (!formData.eventType) {
            return 'Выберите формат мероприятия.';
        }

        if (!formData.serviceType) {
            return 'Укажите желаемый тип сервиса.';
        }

        if (!formData.preferredDate) {
            return 'Выберите дату доставки.';
        }

        const selectedDate = new Date(formData.preferredDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (selectedDate < today) {
            return 'Дата не может быть в прошлом.';
        }

        if (!formData.preferredTime) {
            return 'Выберите окно доставки.';
        }

        return null;
    }

    async submitRequest() {
        if (this.currentUser?.role_name === 'admin' || this.currentUser?.role_name === 'manager') {
            this.showError('Менеджеры и администраторы оформляют заявки только от клиентов.');
            return;
        }

        const formData = this.collectFormData();
        const validationError = this.validateForm(formData);
        if (validationError) {
            this.showError(validationError);
            return;
        }

        try {
            const response = await fetch('/api/service', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || 'Не удалось отправить заявку');
            }
            this.showSuccess(`Заявка отправлена! Мы свяжемся с вами, чтобы подтвердить кейтеринг ${formData.preferredDate} в ${formData.preferredTime}.`);
            document.getElementById('cateringForm').reset();
            this.setDefaultDate();
            if (this.currentUser) {
                this.prefillForm();
                this.loadMyRequests();
            }
            if (this.currentUser?.role_name === 'manager' || this.currentUser?.role_name === 'admin') {
                this.loadAllRequests();
            }
            return result;
        } catch (error) {
            console.error('Ошибка создания заявки на кейтеринг:', error);
            this.showError(error.message || 'Не удалось обработать заявку');
            return null;
        }
    }

    prefillForm() {
        if (this.currentUser?.first_name) {
            document.getElementById('cateringName').value =
                `${this.currentUser.first_name} ${this.currentUser.last_name || ''}`.trim();
        }
        if (this.currentUser?.phone) {
            document.getElementById('cateringPhone').value = this.currentUser.phone;
        }
    }

    updateUI() {
        const authSection = document.getElementById('authSection');
        const userSection = document.getElementById('userSection');
        if (this.currentUser) {
            authSection.style.display = 'none';
            userSection.style.display = 'block';
            document.getElementById('userName').textContent = this.currentUser.first_name || this.currentUser.username;
            if (this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin') {
                document.querySelectorAll('.manager-only').forEach(el => (el.style.display = 'block'));
                this.loadAllRequests();
            }
            this.loadMyRequests();
        } else {
            authSection.style.display = 'block';
            userSection.style.display = 'none';
            document.getElementById('cateringRequestsList').innerHTML =
                '<p class="mb-0">Авторизуйтесь, чтобы отслеживать свои заявки.</p>';
            const adminPanel = document.getElementById('cateringAdminPanel');
            if (adminPanel) adminPanel.style.display = 'none';
        }
    }

    async loadMyRequests() {
        try {
            const response = await fetch('/api/service/my');
            if (!response.ok) {
                if (response.status === 401) {
                    document.getElementById('cateringRequestsList').innerHTML =
                        '<p class="mb-0">Авторизуйтесь, чтобы увидеть историю.</p>';
                    return;
                }
                throw new Error('Не удалось загрузить заявки');
            }
            const requests = await response.json();
            this.renderMyRequests(requests || []);
        } catch (error) {
            console.error('Ошибка загрузки пользовательских заявок:', error);
        }
    }

    renderMyRequests(requests) {
        const container = document.getElementById('cateringRequestsList');
        if (!requests.length) {
            container.innerHTML = '<p class="mb-0">У вас пока нет активных заявок.</p>';
            return;
        }
        container.innerHTML = requests.map(request => `
            <div class="border rounded p-2 mb-2">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <strong>${this.getServiceTypeLabel(request.service_type)}</strong>
                        <div class="small text-muted">${request.event_type} • ${request.guest_count} гостей</div>
                        ${request.company ? `<div class="small">${request.company}</div>` : ''}
                    </div>
                    <span class="badge bg-${this.getStatusColor(request.status)} text-uppercase">${request.status || 'new'}</span>
                </div>
                <div class="small text-muted mt-1">${request.preferred_date} • ${request.preferred_time}</div>
                ${request.manager_comment ? `<div class="small text-success mt-1">Комментарий менеджера: ${request.manager_comment}</div>` : ''}
            </div>
        `).join('');
    }

    async loadAllRequests() {
        try {
            const response = await fetch('/api/service');
            if (!response.ok) throw new Error('Не удалось получить заявки');
            const requests = await response.json();
            this.renderAdminRequests(requests || []);
        } catch (error) {
            console.error('Ошибка загрузки заявок кейтеринга:', error);
        }
    }

    renderAdminRequests(requests) {
        const panel = document.getElementById('cateringAdminPanel');
        const tableBody = document.querySelector('#cateringRequestsTable tbody');
        const counter = document.getElementById('cateringAdminCount');
        if (!panel || !tableBody) return;

        if (!requests.length) {
            panel.style.display = 'none';
            tableBody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Нет активных заявок</td></tr>`;
            if (counter) counter.textContent = '0';
            return;
        }

        panel.style.display = 'block';
        tableBody.innerHTML = requests.map(request => `
            <tr>
                <td>
                    <strong>${request.first_name || 'Гость'} ${request.last_name || ''}</strong>
                    <div class="small text-muted">${request.email || 'email не указан'}</div>
                    ${request.phone ? `<div class="small text-muted">${request.phone}</div>` : ''}
                </td>
                <td>
                    ${request.event_type}<br>
                    <span class="small text-muted">${request.guest_count} гостей</span>
                    ${request.company ? `<div class="small">${request.company}</div>` : ''}
                </td>
                <td>
                    ${this.formatDate(request.preferred_date)}<br>
                    <span class="badge bg-light text-dark">${request.preferred_time}</span>
                </td>
                <td>
                    ${this.getServiceTypeLabel(request.service_type)}
                    ${request.menu_preferences ? `<div class="small text-muted mt-1">${request.menu_preferences}</div>` : ''}
                </td>
                <td style="min-width: 170px;">
                    <select class="form-select form-select-sm catering-status-select"
                            data-request-id="${request.id}"
                            data-comment="${request.manager_comment || ''}">
                        ${this.getStatusOptions(request.status)}
                    </select>
                </td>
                <td>
                    ${request.comments ? `<div class="small"><strong>Клиент:</strong> ${request.comments}</div>` : '<div class="small text-muted">Комментариев нет</div>'}
                    ${request.manager_comment ? `<div class="small text-muted mt-1"><strong>Менеджер:</strong> ${request.manager_comment}</div>` : ''}
                </td>
            </tr>
        `).join('');

        if (counter) counter.textContent = requests.length;
    }

    getServiceTypeLabel(value) {
        const map = {
            breakfast: 'Бизнес-завтрак',
            lunch: 'Комплексный обед',
            dinner: 'Вечернее меню',
            cocktail: 'Фуршет / коктейль',
            tasting: 'Дегустация меню',
            coffee_break: 'Кофе-брейк',
            buffet: 'Шведский стол',
            other: 'Индивидуальный формат'
        };
        return map[value] || value || 'Формат не указан';
    }

    getStatusOptions(currentStatus = 'new') {
        const statuses = [
            { value: 'new', label: 'Новая' },
            { value: 'scheduled', label: 'Подтверждена' },
            { value: 'in_progress', label: 'В подготовке' },
            { value: 'completed', label: 'Проведена' },
            { value: 'cancelled', label: 'Отменена' }
        ];
        return statuses.map(status => `
            <option value="${status.value}" ${status.value === currentStatus ? 'selected' : ''}>
                ${status.label}
            </option>
        `).join('');
    }

    async updateRequestStatus(requestId, status, comment) {
        try {
            const response = await fetch(`/api/service/${requestId}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status, comment })
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Не удалось обновить статус');
            }
            this.showSuccess('Статус заявки обновлён');
            this.loadAllRequests();
        } catch (error) {
            console.error('Ошибка обновления статуса кейтеринга:', error);
            this.showError(error.message);
        }
    }

    getStatusColor(status) {
        switch ((status || '').toLowerCase()) {
            case 'new':
                return 'warning';
            case 'scheduled':
            case 'in_progress':
                return 'info';
            case 'completed':
                return 'success';
            case 'cancelled':
                return 'secondary';
            default:
                return 'primary';
        }
    }

    formatDate(dateString) {
        return new Date(dateString).toLocaleDateString('ru-RU');
    }

    showError(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger alert-dismissible fade show mt-3';
        alert.innerHTML = `
            <strong>Ошибка:</strong> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        const form = document.getElementById('cateringForm');
        form.parentNode.insertBefore(alert, form.nextSibling);
        setTimeout(() => alert.remove(), 5000);
    }

    showSuccess(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-success alert-dismissible fade show mt-3';
        alert.innerHTML = `
            <strong>Готово!</strong> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        const form = document.getElementById('cateringForm');
        form.parentNode.insertBefore(alert, form.nextSibling);
    }
}

const cateringPage = new CateringPage();
window.cateringPage = cateringPage;

