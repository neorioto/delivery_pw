class StatsManager {
    constructor() {
        this.charts = {
            monthly: null,
            orders: null,
            brands: null,
            service: null
        };
        this.currentUser = null;
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.loadDashboardStats();
        this.setupEventListeners();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                // Проверяем права доступа
                if (this.currentUser.role_name !== 'manager' && this.currentUser.role_name !== 'admin') {
                    window.location.href = '/';
                }
            } else {
                window.location.href = '/login';
            }
        } catch (error) {
            console.error('Ошибка проверки авторизации:', error);
            window.location.href = '/login';
        }
    }

    setupEventListeners() {
        const refreshBtn = document.getElementById('refreshStats');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => {
                this.loadDashboardStats();
            });
        }

        setInterval(() => {
            this.loadDashboardStats();
        }, 60000);
    }

    async loadDashboardStats() {
        try {
            this.showLoadingState();

            const response = await fetch('/api/stats/dashboard');

            if (response.status === 403) {
                this.showAccessDenied();
                return;
            }

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const stats = await response.json();
            this.updateDashboard(stats);
            this.updateLastUpdated();
        } catch (error) {
            console.error('Ошибка загрузки статистики:', error);
            this.showErrorState();
        }
    }

    updateDashboard(stats) {
        this.updateElement('totalUsers', stats.users?.total || 0);
        this.updateElement('newUsers', `+${stats.users?.new || 0} за 30 дней`);
        this.updateElement('menuItemsCount', stats.menu?.total || 0);
        this.updateElement('avgDishPrice', `${this.formatPrice(stats.menu?.avgPrice || 0)} за блюдо`);
        this.updateElement('totalOrders', stats.orders?.total || 0);
        this.updateElement('completedOrders', `${stats.orders?.completed || 0} завершено`);
        this.updateElement('totalRevenue', this.formatPrice(stats.orders?.revenue || 0));
        this.updateElement('avgOrderValue', `${this.formatPrice(stats.orders?.avgOrderValue || 0)} в среднем`);

        this.renderMonthlyChart(stats.monthlyStats || []);
        this.renderOrdersStatusChart(stats.orders || {});
        this.renderPopularRestaurantsChart(stats.popularRestaurants || []);
        this.renderCateringChart(stats.service || {});
        this.renderPopularDishes(stats.popularDishes || []);
        this.renderInsights(stats);
    }

    updateElement(id, value) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = value;
        }
    }

    formatPrice(price) {
        return new Intl.NumberFormat('ru-RU', {
            style: 'currency',
            currency: 'BYN',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0
        }).format(price);
    }

    renderMonthlyChart(data) {
        const ctx = document.getElementById('monthlySalesChart');
        if (!ctx) return;

        if (this.charts.monthly) {
            this.charts.monthly.destroy();
        }

        const labels = data.map(item => {
            const date = new Date(item.month);
            return date.toLocaleDateString('ru-RU', { month: 'short', year: 'numeric' });
        }).reverse();

        const ordersData = data.map(item => parseInt(item.orders_count || 0)).reverse();
        const revenueData = data.map(item => parseFloat(item.revenue || 0)).reverse();

        this.charts.monthly = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Количество заказов',
                    data: ordersData,
                    borderColor: 'rgb(75, 192, 192)',
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    yAxisID: 'y',
                    tension: 0.4
                }, {
                    label: 'Выручка (BYN)',
                    data: revenueData,
                    borderColor: 'rgb(255, 99, 132)',
                    backgroundColor: 'rgba(255, 99, 132, 0.2)',
                    yAxisID: 'y1',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false,
                },
                scales: {
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        grid: {
                            drawOnChartArea: false,
                        },
                    },
                }
            }
        });
    }

    renderOrdersStatusChart(orders) {
        const ctx = document.getElementById('ordersStatusChart');
        if (!ctx) return;

        if (this.charts.orders) {
            this.charts.orders.destroy();
        }

        // Используем реальные данные по статусам из сервера
        const statusCounts = orders.statusCounts || {
            pending: 0,
            approved: 0,
            completed: 0,
            rejected: 0
        };

        const labels = ['Ожидают', 'Одобрены', 'Завершены', 'Отклонены'];
        const data = [
            statusCounts.pending || 0,
            statusCounts.approved || 0,
            statusCounts.completed || 0,
            statusCounts.rejected || 0
        ];
        const colors = ['#ffc107', '#0dcaf0', '#198754', '#dc3545'];

        this.charts.orders = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.parsed || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? ((value / total) * 100).toFixed(1) : 0;
                                return `${label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });

        const summaryEl = document.getElementById('ordersStatusSummary');
        if (summaryEl) {
            const total = data.reduce((a, b) => a + b, 0);
            summaryEl.textContent = `Всего: ${total}, Завершено: ${statusCounts.completed || 0}, Отклонено: ${statusCounts.rejected || 0}`;
        }
    }

    renderPopularRestaurantsChart(data) {
        const ctx = document.getElementById('popularRestaurantsChart');
        if (!ctx) return;

        if (this.charts.brands) {
            this.charts.brands.destroy();
        }

        const labels = data.map(item => item.restaurant_name);
        const counts = data.map(item => parseInt(item.count || 0));

        this.charts.brands = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Количество завершённых заказов',
                    data: counts,
                    backgroundColor: 'rgba(54, 162, 235, 0.6)',
                    borderColor: 'rgba(54, 162, 235, 1)',
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });

        const brandsEl = document.getElementById('popularRestaurants');
        if (brandsEl) {
            brandsEl.innerHTML = data.length
                ? data.map(item =>
                    `<div class="d-flex justify-content-between mb-1">
                        <span>${item.restaurant_name}</span>
                        <strong>${item.count}</strong>
                    </div>`
                ).join('')
                : '<div class="text-muted small">Недостаточно данных по заказам</div>';
        }
    }

    renderCateringChart(serviceStats = {}) {
        const ctx = document.getElementById('cateringDistributionChart');
        if (!ctx) return;

        if (this.charts.service) {
            this.charts.service.destroy();
        }

        const summary = serviceStats.summary || {};
        const labels = ['Новые', 'Запланированы', 'Завершены', 'Срочные'];
        const data = [
            summary.pending || 0,
            summary.scheduled || 0,
            summary.completed || 0,
            summary.emergency_total || 0
        ];

        this.charts.service = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        'rgba(255, 206, 86, 0.6)',
                        'rgba(54, 162, 235, 0.6)',
                        'rgba(75, 192, 192, 0.6)',
                        'rgba(255, 99, 132, 0.6)'
                    ],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });

        const summaryEl = document.getElementById('cateringSummary');
        if (summaryEl) {
            const total = data.reduce((a, b) => a + b, 0);
            summaryEl.textContent = `Всего заявок: ${total}. Срочных: ${summary.emergency_total || 0}`;
        }
    }

    renderPopularDishes(dishes) {
        const tableBody = document.querySelector('#popularDishesTable tbody');
        const countEl = document.getElementById('popularDishesCount');
        
        if (countEl) {
            countEl.textContent = `${dishes.length} блюд`;
        }

        if (!tableBody) return;

        if (!dishes || dishes.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="3" class="text-center text-muted">Нет данных</td></tr>';
            return;
        }

        tableBody.innerHTML = dishes.map(dish => `
            <tr>
                <td><strong>${dish.dish_name}</strong><br><span class="text-muted small">${dish.restaurant_name}</span></td>
                <td class="text-center">${dish.sales_count || 0}</td>
                <td class="text-center">${this.formatPrice(parseFloat(dish.avg_price || 0))}</td>
            </tr>
        `).join('');
    }

    renderInsights(stats) {
        const insightsEl = document.getElementById('insightsList');
        if (!insightsEl) return;

        const insights = [];

        if (stats.orders?.completed > 0) {
            insights.push(`Завершено ${stats.orders.completed} заказов`);
        }

        if (stats.orders?.revenue > 0) {
            insights.push(`Общая выручка: ${this.formatPrice(stats.orders.revenue)}`);
        }

        if (stats.users?.new > 0) {
            insights.push(`Новых пользователей за месяц: ${stats.users.new}`);
        }

        if (stats.menu?.total > 0) {
            insights.push(`В меню ${stats.menu.total} блюд, средняя цена ${this.formatPrice(stats.menu.avgPrice || 0)}`);
        }

        if (stats.service?.summary?.scheduled > 0) {
            insights.push(`Запланировано ${stats.service.summary.scheduled} кейтеринг-заявок`);
        }

        if (insights.length === 0) {
            insights.push('Нет данных для анализа');
        }

        insightsEl.innerHTML = insights.map(item => `<li class="mb-2">${item}</li>`).join('');
    }

    showLoadingState() {
        // Можно добавить индикатор загрузки
    }

    showErrorState() {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger';
        alert.textContent = 'Ошибка загрузки статистики. Попробуйте обновить страницу.';
        document.querySelector('main.container').prepend(alert);
    }

    showAccessDenied() {
        const alert = document.createElement('div');
        alert.className = 'alert alert-warning';
        alert.textContent = 'У вас нет доступа к этой странице.';
        document.querySelector('main.container').prepend(alert);
    }

    updateLastUpdated() {
        const lastUpdatedEl = document.getElementById('lastUpdated');
        if (lastUpdatedEl) {
            const now = new Date();
            lastUpdatedEl.textContent = `Обновлено: ${now.toLocaleTimeString('ru-RU')}`;
        }
    }
}

// Глобальные функции для быстрых действий
async function loadSalesReport() {
    try {
        const response = await fetch('/api/stats/sales');
        if (response.ok) {
            const report = await response.json();
            showSalesReport(report);
        } else {
            alert('Ошибка загрузки отчёта по продажам');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Ошибка загрузки отчёта');
    }
}

async function loadUserActivity() {
    try {
        const response = await fetch('/api/stats/user-activity');
        if (response.ok) {
            const activity = await response.json();
            showUserActivity(activity);
        } else {
            alert('Ошибка загрузки активности пользователей');
        }
    } catch (error) {
        console.error('Ошибка:', error);
        alert('Ошибка загрузки активности');
    }
}

function showSalesReport(report) {
    const summary = report.summary;
    const message = [
        'Отчёт по заказам FoodExpress:',
        `• Всего заказов: ${summary.totalOrders}`,
        `• Доставлено: ${summary.completedOrders}`,
        `• Общая выручка: ${new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'BYN' }).format(summary.totalRevenue)}`,
        `• Средний чек: ${new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'BYN' }).format(summary.avgOrderValue)}`
    ].join('\n');

    alert(message);
}

function showUserActivity(activity) {
    if (activity.length === 0) {
        alert('Нет данных об активности пользователей');
        return;
    }

    const topUser = activity[0];
    const lines = [
        'Активность пользователей:',
        `• Всего активных пользователей: ${activity.length}`,
        topUser ? `• Самый активный: ${topUser.username || topUser.email} (${topUser.orders_count || 0} заказов)` : ''
    ].filter(Boolean);

    alert(lines.join('\n'));
}

// Инициализация менеджера статистики
const statsManager = new StatsManager();
