class PromoPage {
    constructor() {
        this.currentUser = null;
        this.selectedOfferId = null;
        this.lastCalculation = null;
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupEventListeners();
        await this.loadPromoOffers();
        await this.loadApplications();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                this.updateAuthUI();
            }
        } catch (error) {
            console.warn('Не удалось получить информацию о пользователе', error);
        }
    }

    setupEventListeners() {
        const ordersPerWeek = document.getElementById('ordersPerWeek');
        ordersPerWeek?.addEventListener('input', () => {
            this.updateOrdersLabel();
        });
        this.updateOrdersLabel();

        const promoCalculator = document.getElementById('promoCalculator');
        promoCalculator?.addEventListener('submit', (event) => {
            event.preventDefault();
            this.calculateSavings();
        });

        document.getElementById('submitPromoApplication')?.addEventListener('click', () => {
            this.submitApplication();
        });
    }

    updateOrdersLabel() {
        const ordersPerWeek = document.getElementById('ordersPerWeek');
        if (ordersPerWeek) {
            document.getElementById('ordersPerWeekValue').textContent = `${ordersPerWeek.value} заказов`;
        }
    }

    async calculateSavings() {
        const payload = {
            averageCheck: parseFloat(document.getElementById('averageCheck').value),
            ordersPerWeek: parseInt(document.getElementById('ordersPerWeek').value, 10),
            planType: document.getElementById('planType').value,
            teamSize: parseInt(document.getElementById('teamSize').value, 10) || 1,
            includeCatering: document.getElementById('includeCatering').checked,
            offerId: this.selectedOfferId
        };

        if (payload.averageCheck <= 0 || payload.ordersPerWeek <= 0) {
            return this.showError('Укажите корректные данные для расчёта.');
        }

        try {
            const response = await fetch('/api/credit/calculate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Не удалось выполнить расчёт');
            }

            const result = await response.json();
            this.lastCalculation = { result, input: payload };
            this.displayCalculationResult(result);
        } catch (error) {
            console.error('Ошибка расчёта подписки:', error);
            this.showError(error.message);
        }
    }

    displayCalculationResult(result) {
        document.getElementById('resultPlan').textContent = result.planLabel || 'Промо программа';
        document.getElementById('resultMonthlyOrders').textContent = result.monthlyOrders;
        document.getElementById('resultBaseCost').textContent = this.formatCurrency(result.baseCost);
        document.getElementById('resultDiscount').textContent = `${this.formatCurrency(result.discountValue)} (${result.discountPercent.toFixed(1)}%)`;
        document.getElementById('resultDeliverySavings').textContent = this.formatCurrency(result.deliverySavings);
        document.getElementById('resultCatering').textContent = this.formatCurrency(result.cateringValue);
        document.getElementById('resultSubscription').textContent = `-${this.formatCurrency(result.subscriptionCost)}`;
        document.getElementById('resultTotalSavings').textContent = this.formatCurrency(result.totalSavings);
        document.getElementById('resultEffective').textContent = this.formatCurrency(result.effectiveMonthlyCost);

        document.getElementById('calculationResult').style.display = 'block';
        document.getElementById('calculationResult').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    async loadPromoOffers() {
        try {
            const response = await fetch('/api/credit/offers');
            if (!response.ok) throw new Error();
            const offers = await response.json();
            this.renderPromoOffers(offers);
        } catch (error) {
            console.error('Ошибка загрузки промо-предложений:', error);
            const container = document.getElementById('promoOffers');
            if (container) {
                container.innerHTML = '<p class="text-danger small mb-0">Не удалось загрузить предложения. Попробуйте позже.</p>';
            }
        }
    }

    renderPromoOffers(offers) {
        const container = document.getElementById('promoOffers');
        if (!container) return;

        if (!offers.length) {
            container.innerHTML = '<p class="text-muted small mb-0">Пока нет активных предложений.</p>';
            return;
        }

        container.innerHTML = offers.map((offer) => `
            <article class="border rounded-3 p-3 mb-3 ${offer.id === this.selectedOfferId ? 'border-2 border-dark' : ''}">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="pe-2">
                        <h4 class="h6 mb-1">${this.escapeHtml(offer.name)}</h4>
                        <p class="small text-muted mb-2">${this.escapeHtml(offer.description || 'Постоянная акция FoodExpress')}</p>
                        <ul class="list-unstyled small mb-2">
                            ${offer.discount_percent ? `<li class="mb-1">Скидка до ${offer.discount_percent}%</li>` : ''}
                            ${offer.min_order_amount ? `<li class="mb-1">От ${this.formatCurrency(offer.min_order_amount)}</li>` : ''}
                            ${offer.valid_until ? `<li class="mb-1">Действует до ${new Date(offer.valid_until).toLocaleDateString('ru-RU')}</li>` : ''}
                        </ul>
                        ${offer.special_conditions ? `<p class="small text-muted mb-0">${this.escapeHtml(offer.special_conditions)}</p>` : ''}
                    </div>
                    <span class="badge bg-warning text-dark">${offer.discount_percent || 5}%</span>
                </div>
                <button class="btn btn-outline-primary btn-sm mt-3 w-100" onclick="promoPage.selectOffer(${offer.id})">
                    Использовать промо
                </button>
            </article>
        `).join('');
    }

    selectOffer(offerId) {
        this.selectedOfferId = offerId;
        this.loadPromoOffers().then(() => {
            this.showSuccess('Промокод применён. Пересчитайте выгоду для обновления данных.');
        });
    }

    async loadApplications() {
        if (!this.currentUser) return;

        try {
            const isManager = this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin';
            const endpoint = isManager ? '/api/credit/applications' : '/api/credit/applications/me';
            const response = await fetch(endpoint);
            if (!response.ok) throw new Error('Не удалось загрузить заявки');
            const applications = await response.json();
            this.renderApplications(applications, isManager);
        } catch (error) {
            console.error('Ошибка загрузки заявок:', error);
        }
    }

    renderApplications(applications, isManager) {
        const section = document.getElementById('applicationsSection');
        const tableBody = document.querySelector('#applicationsTable tbody');
        const counter = document.getElementById('applicationsCount');
        if (!section || !tableBody) return;

        if (!applications || !applications.length) {
            section.style.display = 'none';
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6" class="text-center text-muted">Заявок пока нет</td>
                </tr>
            `;
            if (counter) counter.textContent = '0';
            return;
        }

        section.style.display = 'block';
        tableBody.innerHTML = applications.map((application) => `
            <tr>
                <td>
                    <strong>${this.escapeHtml(application.offer_name || 'Индивидуальное промо')}</strong>
                    ${isManager ? `
                        <div class="small text-muted">
                            ${this.escapeHtml(application.first_name || '')} ${this.escapeHtml(application.last_name || '')}<br>
                            ${this.escapeHtml(application.email || '')}${application.phone ? `<br>${this.escapeHtml(application.phone)}` : ''}
                        </div>` : ''}
                </td>
                <td>${this.formatCurrency(application.check_amount)}</td>
                <td>${application.desired_discount ? `${application.desired_discount}%` : '—'}</td>
                <td class="text-capitalize">${application.plan_type || 'standard'}</td>
                <td><span class="badge bg-${this.getStatusColor(application.status)}">${this.translateStatus(application.status)}</span></td>
                <td class="manager-only" style="${isManager ? '' : 'display:none;'}">
                    ${application.comments ? `<span class="small">${this.escapeHtml(application.comments)}</span>` : '<span class="text-muted small">—</span>'}
                </td>
            </tr>
        `).join('');

        if (counter) counter.textContent = applications.length;

        const managerHeader = document.querySelector('#applicationsTable th.manager-only');
        managerHeader && (managerHeader.style.display = isManager ? '' : 'none');
        document.querySelectorAll('#applicationsTable td.manager-only').forEach((cell) => {
            cell.style.display = isManager ? '' : 'none';
        });
    }

    async submitApplication() {
        if (!this.currentUser) {
            this.showError('Для оформления запроса войдите в аккаунт.');
            window.location.href = '/login';
            return;
        }

        if (!this.lastCalculation) {
            this.showError('Рассчитайте выгоду перед отправкой заявки.');
            return;
        }

        const { input, result } = this.lastCalculation;
        const comment = document.getElementById('promoApplicationComment').value.trim();

        try {
            const response = await fetch('/api/credit/apply', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    offerId: this.selectedOfferId,
                    checkAmount: input.averageCheck * Math.max(1, input.ordersPerWeek),
                    desiredDiscount: result.discountPercent,
                    planType: input.planType,
                    comments: comment
                })
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Не удалось отправить заявку');
            }

            this.showSuccess('Запрос отправлен! Менеджер свяжется в ближайшее время.');
            document.getElementById('promoApplicationComment').value = '';
            await this.loadApplications();
        } catch (error) {
            console.error('Ошибка отправки заявки:', error);
            this.showError(error.message);
        }
    }

    updateAuthUI() {
        const authSection = document.getElementById('authSection');
        const userSection = document.getElementById('userSection');
        if (!authSection || !userSection) return;

        if (this.currentUser) {
            authSection.style.display = 'none';
            userSection.style.display = 'block';
            document.getElementById('userName').textContent = this.currentUser.first_name || this.currentUser.username;

            if (this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin') {
                document.querySelectorAll('.manager-only').forEach((el) => (el.style.display = 'block'));
            }
        } else {
            authSection.style.display = 'block';
            userSection.style.display = 'none';
        }
    }

    formatCurrency(value) {
        return new Intl.NumberFormat('be-BY', {
            style: 'currency',
            currency: 'BYN',
            minimumFractionDigits: 2
        }).format(Number(value || 0));
    }

    getStatusColor(status) {
        switch (status) {
            case 'approved':
            case 'confirmed':
                return 'success';
            case 'pending':
            case 'new':
                return 'warning';
            case 'rejected':
            case 'declined':
                return 'danger';
            case 'processing':
            case 'in_review':
                return 'info';
            default:
                return 'secondary';
        }
    }

    translateStatus(status) {
        const map = {
            new: 'новая',
            pending: 'ожидает',
            in_review: 'на рассмотрении',
            processing: 'обработка',
            approved: 'одобрено',
            confirmed: 'подтверждено',
            rejected: 'отклонено',
            declined: 'отклонено',
            completed: 'завершено'
        };
        return map[status] || status;
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showError(message) {
        if (window.showNotification) {
            window.showNotification(message, 'error');
        } else {
            alert(`Ошибка: ${message}`);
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

function contactPromoManager() {
    if (promoPage.currentUser) {
        window.location.href = '/chat';
    } else {
        window.location.href = '/login';
    }
}

const promoPage = new PromoPage();

