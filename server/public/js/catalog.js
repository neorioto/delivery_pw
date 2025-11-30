class MenuPage {
    constructor() {
        this.currentUser = null;
        this.menuItems = [];
        this.filteredItems = [];
        this.currentMenuItem = null;
        this.currentPage = 1;
        this.itemsPerPage = 9;
        this.orderModal = null;
        this.detailsModal = null;
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupEventListeners();
        await this.loadRestaurants();
        await this.loadMenuItems();
        if (this.currentUser) {
            this.loadMyOrders();
        }
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                this.updateAuthUI();
            }
        } catch (error) {
            console.warn('Не удалось получить текущего пользователя:', error);
        }
    }

    updateAuthUI() {
        const authSection = document.getElementById('authSection');
        const userSection = document.getElementById('userSection');
        if (this.currentUser) {
            authSection.style.display = 'none';
            userSection.style.display = 'flex';
            document.getElementById('userName').textContent = this.currentUser.username;
            if (this.currentUser.role_name === 'client') {
                document.getElementById('myOrdersSection').style.display = 'block';
            }
        } else {
            authSection.style.display = 'flex';
            userSection.style.display = 'none';
        }
    }

    setupEventListeners() {
        document.getElementById('applyFilters').addEventListener('click', () => {
            this.currentPage = 1;
            this.loadMenuItems();
        });

        document.getElementById('resetFilters').addEventListener('click', () => {
            ['filterRestaurant', 'filterCategory', 'filterCuisine', 'filterSpice'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.value = 'all';
            });
            document.getElementById('filterMinPrice').value = '';
            document.getElementById('filterMaxPrice').value = '';
            document.getElementById('filterSort').value = 'newest';
            this.currentPage = 1;
            this.loadMenuItems();
        });

        document.getElementById('filterSort').addEventListener('change', () => {
            this.currentPage = 1;
            this.loadMenuItems();
        });

        const orderForm = document.getElementById('orderForm');
        orderForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            if (!orderForm.checkValidity()) {
                orderForm.classList.add('was-validated');
                return;
            }
            await this.submitOrder();
        });

        ['orderQuantity', 'extraExpress', 'extraCutlery', 'extraEco'].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                el.addEventListener('change', () => this.updateOrderSummary());
            }
        });
    }

    async loadRestaurants() {
        try {
            const response = await fetch('/api/menu/restaurants');
            const restaurants = await response.json();
            const select = document.getElementById('filterRestaurant');
            restaurants.forEach(name => {
                const option = document.createElement('option');
                option.value = name;
                option.textContent = name;
                select.appendChild(option);
            });
        } catch (error) {
            console.error('Ошибка загрузки ресторанов:', error);
        }
    }

    buildFilterParams() {
        const params = new URLSearchParams();
        const restaurant = document.getElementById('filterRestaurant').value;
        const category = document.getElementById('filterCategory').value;
        const cuisine = document.getElementById('filterCuisine').value;
        const spice = document.getElementById('filterSpice').value;
        const minPrice = document.getElementById('filterMinPrice').value;
        const maxPrice = document.getElementById('filterMaxPrice').value;
        const sortBy = document.getElementById('filterSort').value;

        if (restaurant !== 'all') params.append('restaurant', restaurant);
        if (category !== 'all') params.append('category', category);
        if (cuisine !== 'all') params.append('cuisine', cuisine);
        if (spice !== 'all') params.append('spiceLevel', spice);
        if (minPrice) params.append('minPrice', minPrice);
        if (maxPrice) params.append('maxPrice', maxPrice);
        if (sortBy) params.append('sortBy', sortBy);

        return params;
    }

    async loadMenuItems() {
        this.toggleLoading(true);
        try {
            const params = this.buildFilterParams();
            const response = await fetch(`/api/menu?${params.toString()}`);
            if (!response.ok) throw new Error('Ошибка сервера');
            const items = await response.json();
            this.menuItems = Array.isArray(items) ? items : [];
            this.filteredItems = this.menuItems;
            this.renderMenuItems();
        } catch (error) {
            console.error('Ошибка загрузки меню:', error);
            this.showError('Не удалось загрузить меню. Попробуйте позже.');
        } finally {
            this.toggleLoading(false);
        }
    }

    renderMenuItems() {
        const container = document.getElementById('menuContainer');
        const emptyState = document.getElementById('noItemsFound');
        const countBadge = document.getElementById('menuCount');

        const totalItems = this.filteredItems.length;
        countBadge.textContent = totalItems;

        if (totalItems === 0) {
            container.innerHTML = '';
            emptyState.style.display = 'block';
            document.getElementById('paginationContainer').style.display = 'none';
            return;
        }

        emptyState.style.display = 'none';
        const start = (this.currentPage - 1) * this.itemsPerPage;
        const end = start + this.itemsPerPage;
        const chunk = this.filteredItems.slice(start, end);
        container.innerHTML = chunk.map(item => this.getMenuCardTemplate(item)).join('');
        this.renderPagination(Math.ceil(totalItems / this.itemsPerPage));
    }

    getMenuCardTemplate(item) {
        return `
            <div class="col-md-4">
                <div class="card h-100 shadow-sm">
                    <div class="position-relative">
                        <img src="${this.getMenuImage(item, 0)}" class="card-img-top" alt="${item.dish_name}" onerror="this.src='/images/placeholder.svg'" style="height:220px;object-fit:cover;">
                        <span class="badge bg-${item.availability_status === 'available' ? 'success' : 'secondary'} position-absolute top-0 end-0 m-2">
                            ${item.availability_status === 'available' ? 'В наличии' : 'Недоступно'}
                        </span>
                    </div>
                    <div class="card-body d-flex flex-column">
                        <h5 class="card-title mb-1">${item.dish_name}</h5>
                        <p class="text-muted mb-2 small">${item.restaurant_name}</p>
                        <div class="mb-3">
                            <span class="badge bg-light text-dark me-1">${item.category || 'Меню'}</span>
                            <span class="badge bg-light text-dark me-1">${item.cuisine_type || 'Кухня'}</span>
                            <span class="badge bg-light text-dark">${item.spice_level || 'Нейтрально'}</span>
                        </div>
                        <p class="text-muted small flex-grow-1">${item.description || 'Авторское блюдо партнёрского ресторана.'}</p>
                        <div class="d-flex justify-content-between align-items-center mt-2">
                            <span class="h5 mb-0 text-primary">${this.formatPrice(item.price)}</span>
                            <button class="btn btn-outline-primary btn-sm" onclick="menuPage.openDetails(${item.id})">Подробнее</button>
                        </div>
                        ${this.currentUser && this.currentUser.role_name === 'client' && item.availability_status === 'available'
            ? `<button class="btn btn-success w-100 mt-3" onclick="menuPage.startOrder(${item.id})"><i class="bi bi-bag-check"></i> Заказать</button>`
            : ''}
                    </div>
                </div>
            </div>
        `;
    }

    renderPagination(totalPages) {
        const container = document.getElementById('paginationContainer');
        if (totalPages <= 1) {
            container.style.display = 'none';
            return;
        }
        container.style.display = 'flex';
        let html = '<nav><ul class="pagination pagination-sm justify-content-center">';
        for (let page = 1; page <= totalPages; page++) {
            html += `
                <li class="page-item ${page === this.currentPage ? 'active' : ''}">
                    <a class="page-link" href="#" onclick="menuPage.changePage(${page});return false;">${page}</a>
                </li>`;
        }
        html += '</ul></nav>';
        container.innerHTML = html;
    }

    changePage(page) {
        this.currentPage = page;
        this.renderMenuItems();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    async openDetails(id) {
        try {
            const response = await fetch(`/api/menu/${id}`);
            if (!response.ok) throw new Error('Блюдо не найдено');
            const item = await response.json();
            this.currentMenuItem = item;
            document.getElementById('menuModalTitle').textContent = `${item.dish_name} — ${item.restaurant_name}`;
            document.getElementById('menuModalBody').innerHTML = this.getModalTemplate(item);
            const modalEl = document.getElementById('menuItemModal');
            this.detailsModal = bootstrap.Modal.getOrCreateInstance(modalEl);
            this.detailsModal.show();
            document.getElementById('modalOrderButton').onclick = () => this.startOrder(item.id);
            document.getElementById('modalChatButton').onclick = () => this.startChat(item);
        } catch (error) {
            console.error('Ошибка загрузки блюда:', error);
            this.showError('Не удалось загрузить информацию о блюде');
        }
    }

    getModalTemplate(item) {
        const gallery = Array.isArray(item.images) ? item.images.slice(1, 4) : [];
        return `
            <div class="row">
                <div class="col-md-6 mb-3 mb-md-0">
                    <img src="${this.getMenuImage(item, 0)}" class="img-fluid rounded" alt="${item.dish_name}" onerror="this.src='/images/placeholder.svg'">
                    <div class="d-flex gap-2 mt-2">
                        ${gallery.map(img => `<img src="${this.normalizePath(img)}" class="img-thumbnail" style="width:80px;height:80px;object-fit:cover;" onerror="this.src='/images/placeholder.svg'">`).join('')}
                    </div>
                </div>
                <div class="col-md-6">
                    <p class="text-muted mb-1">${item.restaurant_name}</p>
                    <h4 class="text-primary">${this.formatPrice(item.price)}</h4>
                    <p class="mb-2"><strong>Категория:</strong> ${item.category || 'Меню'}</p>
                    <p class="mb-2"><strong>Кухня:</strong> ${item.cuisine_type || 'Международная'}</p>
                    <p class="mb-2"><strong>Подача:</strong> ${item.serving_type || 'Порция'}</p>
                    <p class="mb-2"><strong>Острота:</strong> ${item.spice_level || 'Нейтральная'}</p>
                    <p class="mb-2"><strong>Готовность:</strong> ${item.prep_time_minutes ? `~${item.prep_time_minutes} мин` : 'уточняется'}</p>
                    <p class="mt-3">${item.description || 'Наш партнёр обновит описание блюда в ближайшее время.'}</p>
                </div>
            </div>
        `;
    }

    startChat(item) {
        if (!this.currentUser) {
            window.location.href = '/login';
            return;
        }
        const params = new URLSearchParams({
            topic: item.dish_name,
            restaurant: item.restaurant_name
        });
        window.location.href = `/chat?${params.toString()}`;
    }

    async startOrder(id) {
        if (!this.currentUser) {
            window.location.href = '/login';
            return;
        }
        if (this.currentUser.role_name !== 'client') {
            this.showError('Только клиенты могут оформлять доставку.');
            return;
        }
        try {
            const response = await fetch(`/api/menu/${id}`);
            if (!response.ok) throw new Error('Блюдо не найдено');
            const item = await response.json();
            this.currentMenuItem = item;
            document.getElementById('orderMenuItemId').value = item.id;
            document.getElementById('orderItemPreview').innerHTML = `
                <div class="d-flex align-items-center">
                    <img src="${this.getMenuImage(item, 0)}" class="rounded me-3" style="width:80px;height:80px;object-fit:cover;" onerror="this.src='/images/placeholder.svg'">
                    <div>
                        <p class="text-muted small mb-0">${item.restaurant_name}</p>
                        <h5 class="mb-0">${item.dish_name}</h5>
                    </div>
                </div>
            `;
            document.getElementById('orderForm').reset();
            document.getElementById('orderForm').classList.remove('was-validated');
            document.getElementById('orderBasePrice').textContent = this.formatPrice(item.price);
            document.getElementById('orderQuantity').value = 1;
            this.updateOrderSummary();
            this.orderModal = bootstrap.Modal.getOrCreateInstance(document.getElementById('orderModal'));
            this.orderModal.show();
        } catch (error) {
            console.error('Ошибка подготовки заказа:', error);
            this.showError('Не удалось подготовить заказ');
        }
    }

    updateOrderSummary() {
        if (!this.currentMenuItem) return;
        const quantity = Math.max(1, parseInt(document.getElementById('orderQuantity').value, 10) || 1);
        let total = this.currentMenuItem.price * quantity;
        if (document.getElementById('extraExpress').checked) total += 6;
        if (document.getElementById('extraCutlery').checked) total += 1 * quantity;
        if (document.getElementById('extraEco').checked) total += 0.8 * quantity;
        document.getElementById('orderTotalPrice').textContent = this.formatPrice(total);
    }

    getSelectedExtras() {
        const extras = [];
        if (document.getElementById('extraExpress').checked) extras.push('express_delivery');
        if (document.getElementById('extraCutlery').checked) extras.push('cutlery');
        if (document.getElementById('extraEco').checked) extras.push('eco_packaging');
        return extras;
    }

    async submitOrder() {
        if (!this.currentMenuItem) return;
        const payload = {
            menuItemId: parseInt(document.getElementById('orderMenuItemId').value, 10),
            paymentMethod: document.getElementById('orderPaymentMethod').value,
            deliveryAddress: document.getElementById('orderAddress').value,
            deliverySlot: document.getElementById('orderDeliverySlot').value,
            comments: document.getElementById('orderComment').value,
            customerName: document.getElementById('orderFullName').value,
            customerPhone: document.getElementById('orderPhone').value,
            customerEmail: document.getElementById('orderEmail').value,
            quantity: parseInt(document.getElementById('orderQuantity').value, 10) || 1,
            extras: this.getSelectedExtras(),
            totalAmount: this.parsePrice(document.getElementById('orderTotalPrice').textContent)
        };

        try {
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Не удалось оформить заказ');
            }
            this.showSuccess('Заказ отправлен. Менеджер подтвердит доставку в ближайшее время.');
            if (this.orderModal) {
                this.orderModal.hide();
            }
            if (this.currentUser) {
                this.loadMyOrders();
            }
        } catch (error) {
            console.error('Ошибка оформления заказа:', error);
            this.showError(error.message);
        }
    }

    async loadMyOrders() {
        try {
            const response = await fetch('/api/orders/my');
            if (!response.ok) return;
            const orders = await response.json();
            this.renderMyOrders(Array.isArray(orders) ? orders : []);
        } catch (error) {
            console.error('Ошибка загрузки заказов пользователя:', error);
        }
    }

    renderMyOrders(orders) {
        const container = document.getElementById('myOrdersList');
        document.getElementById('ordersCount').textContent = orders.length;
        if (!orders.length) {
            container.innerHTML = '<p class="text-muted mb-0">У вас пока нет оформленных заказов.</p>';
            return;
        }
        container.innerHTML = orders.map(order => `
            <div class="border-bottom pb-3 mb-3">
                <div class="d-flex justify-content-between">
                    <div>
                        <h6 class="mb-1">${order.dish_name || 'Блюдо'}</h6>
                        <p class="mb-1 text-muted small">${order.restaurant_name || ''}</p>
                        <p class="mb-0 text-muted small">${new Date(order.order_date).toLocaleString('ru-RU')}</p>
                    </div>
                    <div class="text-end">
                        <span class="badge bg-${this.getOrderStatusColor(order.status)}">${this.getOrderStatusLabel(order.status)}</span>
                        <p class="h6 mt-2 mb-0">${this.formatPrice(order.total_amount)}</p>
                    </div>
                </div>
            </div>
        `).join('');
    }

    getOrderStatusColor(status = '') {
        switch ((status || '').toLowerCase()) {
            case 'approved':
            case 'completed':
                return 'success';
            case 'pending':
                return 'warning';
            case 'rejected':
                return 'danger';
            default:
                return 'secondary';
        }
    }

    getOrderStatusLabel(status = '') {
        switch ((status || '').toLowerCase()) {
            case 'approved':
                return 'Подтверждён';
            case 'completed':
                return 'Доставлен';
            case 'rejected':
                return 'Отменён';
            default:
                return 'В обработке';
        }
    }

    getMenuImage(item, index) {
        if (Array.isArray(item.images) && item.images[index]) {
            return this.normalizePath(item.images[index]);
        }
        return `/images/menu/${this.slugify(item.dish_name || 'dish')}-${index + 1}.png`;
    }

    normalizePath(path) {
        if (!path) return '/images/placeholder.svg';
        if (path.startsWith('http') || path.startsWith('/')) return path;
        return `/images/${path}`;
    }

    slugify(text = '') {
        return text.toString().toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '-');
    }

    formatPrice(value = 0) {
        const number = parseFloat(value) || 0;
        return `${number.toFixed(2)} BYN`;
    }

    parsePrice(text = '0') {
        return parseFloat(text.replace(/[^\d.,]/g, '').replace(',', '.')) || 0;
    }

    toggleLoading(state) {
        document.getElementById('loadingIndicator').style.display = state ? 'block' : 'none';
    }

    showError(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger position-fixed top-0 end-0 m-3 shadow';
        alert.style.zIndex = 1060;
        alert.innerHTML = `<strong>Ошибка:</strong> ${message}`;
        document.body.appendChild(alert);
        setTimeout(() => alert.remove(), 4000);
    }

    showSuccess(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-success position-fixed top-0 end-0 m-3 shadow';
        alert.style.zIndex = 1060;
        alert.textContent = message;
        document.body.appendChild(alert);
        setTimeout(() => alert.remove(), 4000);
    }
}

const menuPage = new MenuPage();
window.menuPage = menuPage;
