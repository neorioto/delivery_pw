class ContactsPage {
    constructor() {
        this.currentUser = null;
        this.orgInfo = null;
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupEventListeners();
        await this.loadInfo();
        await this.loadStaff();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                this.updateAuthUI();
                this.prefillContactForm();
            }
        } catch (error) {
            console.warn('Не удалось получить данные пользователя');
        }
    }

    setupEventListeners() {
        const contactForm = document.getElementById('contactForm');
        contactForm?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.submitContactForm();
        });

        const tastingForm = document.getElementById('tastingForm');
        tastingForm?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.submitTastingRequest();
        });

        const tastingDate = document.getElementById('tastingDate');
        if (tastingDate) {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            tastingDate.min = tomorrow.toISOString().split('T')[0];
            tastingDate.value = tastingDate.min;
        }

        const tastingTime = document.getElementById('tastingTime');
        if (tastingTime) {
            tastingTime.value = '12:00';
        }
    }

    async loadInfo() {
        try {
            const response = await fetch('/api/contacts/info');
            const info = await response.json();
            this.orgInfo = info;
            this.updateSocialLinks(info.social);
            this.updateQrCodes(info);
        } catch (error) {
            console.error('Ошибка получения информации о компании:', error);
        }
    }

    async loadStaff() {
        try {
            const response = await fetch('/api/contacts/staff');
            const staff = await response.json();
            this.renderStaff(staff);
        } catch (error) {
            console.error('Ошибка загрузки сотрудников:', error);
            this.renderStaff([]);
        }
    }

    renderStaff(staff) {
        const container = document.getElementById('staffList');
        if (!container) return;
        if (!staff.length) {
            container.innerHTML = '<p class="text-muted text-center">Информация о сотрудниках временно недоступна.</p>';
            return;
        }

        const departments = this.orgInfo?.departments || [];
        const summary = departments.length
            ? `<div class="alert alert-light border mb-3 small">
                    <strong>Отделы FoodExpress:</strong>
                    <ul class="mb-0 mt-2">
                        ${departments.map(dep => `<li>${dep.department}: ${dep.staff_count} сотрудников</li>`).join('')}
                    </ul>
               </div>`
            : '';

        const staffHtml = staff.map(employee => `
            <div class="staff-member mb-3 pb-3 border-bottom">
                <div class="d-flex align-items-start">
                    <div class="flex-shrink-0">
                        <div class="staff-avatar bg-primary text-white rounded-circle d-flex align-items-center justify-content-center" style="width:50px;height:50px;">
                            ${this.getInitials(employee.first_name, employee.last_name)}
                        </div>
                    </div>
                    <div class="flex-grow-1 ms-3">
                        <h6 class="mb-1">${employee.first_name} ${employee.last_name}</h6>
                        <p class="mb-1 text-muted small">${employee.position} • ${employee.department}</p>
                        <div class="small">
                            <div>📧 ${employee.email}</div>
                            ${employee.phone ? `<div>📞 ${employee.phone}</div>` : ''}
                            ${employee.hire_date ? `<div>📅 В команде с ${new Date(employee.hire_date).getFullYear()} года</div>` : ''}
                        </div>
                    </div>
                </div>
            </div>
        `).join('');

        container.innerHTML = summary + staffHtml;
    }

    async submitContactForm() {
        const payload = {
            name: document.getElementById('contactName').value.trim(),
            phone: document.getElementById('contactPhone').value.trim(),
            email: document.getElementById('contactEmail').value.trim(),
            subject: document.getElementById('contactSubject').value.trim(),
            message: document.getElementById('contactMessage').value.trim()
        };

        const validationError = this.validateContactForm(payload);
        if (validationError) {
            this.showError(validationError);
            return;
        }

        try {
            const response = await fetch('/api/contacts/request', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || 'Не удалось отправить сообщение');
            }

            this.showSuccess('Сообщение отправлено! Мы свяжемся с вами.');
            document.getElementById('contactForm').reset();
            this.prefillContactForm();
        } catch (error) {
            console.error('Ошибка отправки сообщения:', error);
            this.showError(error.message);
        }
    }

    async submitTastingRequest() {
        if (!this.currentUser) {
            this.showError('Для запроса дегустации выполните вход.');
            window.location.href = '/login';
            return;
        }

        if (this.currentUser.role_name === 'admin' || this.currentUser.role_name === 'manager') {
            this.showError('Менеджеры и администраторы не отправляют дегустации от себя.');
            return;
        }

        const payload = {
            menuItemId: document.getElementById('tastingDish').value.trim(),
            preferredDate: document.getElementById('tastingDate').value,
            preferredTime: document.getElementById('tastingTime').value,
            comments: document.getElementById('tastingComment').value.trim()
        };

        const validationError = this.validateTastingForm(payload);
        if (validationError) {
            this.showError(validationError);
            return;
        }

        try {
            const response = await fetch('/api/contacts/tastings', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.error || 'Не удалось отправить запрос');
            }

            this.showSuccess('Запрос на дегустацию отправлен. Менеджер свяжется с вами в ближайшее время.');
            document.getElementById('tastingForm').reset();
            this.setupEventListeners();
            return result;
        } catch (error) {
            console.error('Ошибка отправки дегустации:', error);
            this.showError(error.message);
            return null;
        }
    }

    validateContactForm(formData) {
        if (!formData.name || formData.name.length < 3) {
            return 'Укажите имя (минимум 3 символа).';
        }
        const phonePattern = /^\+?375[\s-]?(?:\(?(17|25|29|33|44)\)?)[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/;
        if (!phonePattern.test(formData.phone)) {
            return 'Укажите телефон в формате +375 XX XXX-XX-XX.';
        }
        if (formData.email) {
            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailPattern.test(formData.email)) {
                return 'Проверьте корректность email.';
            }
        }
        if (!formData.subject || formData.subject.length < 3) {
            return 'Укажите тему сообщения.';
        }
        if (!formData.message || formData.message.length < 10) {
            return 'Сообщение должно содержать не менее 10 символов.';
        }
        return null;
    }

    validateTastingForm(formData) {
        if (!formData.menuItemId) {
            return 'Укажите название блюда или ресторана.';
        }
        if (!formData.preferredDate) {
            return 'Выберите дату дегустации.';
        }
        const selectedDate = new Date(formData.preferredDate);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        if (selectedDate < today) {
            return 'Дата не может быть в прошлом.';
        }
        if (!formData.preferredTime) {
            return 'Выберите время дегустации.';
        }
        return null;
    }

    prefillContactForm() {
        if (!this.currentUser) return;
        if (this.currentUser.first_name) {
            document.getElementById('contactName').value =
                `${this.currentUser.first_name} ${this.currentUser.last_name || ''}`.trim();
        }
        if (this.currentUser.phone) {
            document.getElementById('contactPhone').value = this.currentUser.phone;
        }
        if (this.currentUser.email) {
            document.getElementById('contactEmail').value = this.currentUser.email;
        }
    }

    updateAuthUI() {
        const authSection = document.getElementById('authSection');
        const userSection = document.getElementById('userSection');
        if (this.currentUser) {
            authSection.style.display = 'none';
            userSection.style.display = 'block';
            document.getElementById('userName').textContent = this.currentUser.first_name || this.currentUser.username;
            if (this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin') {
                document.querySelectorAll('.manager-only').forEach(el => (el.style.display = 'block'));
            }
        } else {
            authSection.style.display = 'block';
            userSection.style.display = 'none';
        }
    }

    updateSocialLinks(social = {}) {
        document.querySelectorAll('[data-social]').forEach(link => {
            const key = link.getAttribute('data-social');
            if (social[key]) {
                link.href = social[key];
            }
        });
    }

    updateQrCodes(info = {}) {
        const mapAddress = info.address || 'г. Минск, ул. Зыбицкая, 9';
        const mapLink = `https://yandex.ru/maps/?text=${encodeURIComponent(mapAddress)}`;
        const courierImg = document.getElementById('qrCourier');
        if (courierImg) {
            courierImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(mapLink)}`;
        }

        const whatsappLink = info.social?.whatsapp || 'https://wa.me/375448882211';
        document.getElementById('qrWhatsApp')?.setAttribute('src', `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(whatsappLink)}`);
        const whatsappAnchor = document.getElementById('qrWhatsAppLink');
        if (whatsappAnchor) {
            whatsappAnchor.href = whatsappLink;
        }
    }

    getInitials(firstName, lastName) {
        return ((firstName?.[0] || '') + (lastName?.[0] || '')).toUpperCase();
    }

    showError(message) {
        if (window.showNotification) {
            window.showNotification(message, 'error');
        } else {
            alert('Ошибка: ' + message);
        }
    }

    showSuccess(message) {
        if (window.showNotification) {
            window.showNotification(message, 'success');
        } else {
            alert(message);
        }
    }
}

function openMaps() {
    const address = contactsPage?.orgInfo?.address || 'г. Минск, ул. Зыбицкая, 9';
    window.open(`https://yandex.ru/maps/?text=${encodeURIComponent(address)}`, '_blank');
}

const contactsPage = new ContactsPage();

