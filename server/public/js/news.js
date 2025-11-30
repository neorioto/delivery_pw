class NewsPage {
    constructor() {
        this.news = [];
        this.currentCategory = 'all';
        this.init();
    }

    async init() {
        await this.loadNews();
        this.setupEventListeners();
        this.renderNews();
    }

    setupEventListeners() {
        // Фильтрация по категориям
        document.querySelectorAll('[data-category]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                document.querySelectorAll('[data-category]').forEach(l => l.classList.remove('active'));
                link.classList.add('active');
                this.currentCategory = link.dataset.category;
                this.renderNews();
            });
        });

        // Подписка на новости
        const newsletterForm = document.getElementById('newsletterForm');
        if (newsletterForm) {
            newsletterForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.subscribeNewsletter();
            });
        }
    }

    async loadNews() {
        try {
            this.news = [
                {
                    id: 1,
                    title: 'Завтраки FoodExpress: доставка с 7 утра и скидка 20%',
                    category: 'promotions',
                    date: '2025-02-12',
                    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=900&auto=format&fit=crop',
                    excerpt: 'Открываем утренние слоты. Пока действует промокод MORNING20 — скидка на первые два заказа до 12:00.',
                    content: 'С 12 февраля курьеры FoodExpress принимают заказы с 07:00. В приложении появился фильтр «Завтраки», а рестораны Avocado Cafe, Good Morning и Healthy Bar предлагают тосты, боулы и свежие соки. Введите MORNING20 при оформлении — скидка 20% на два первых утренних заказа.'
                },
                {
                    id: 2,
                    title: 'В FoodExpress подключился ресторан «Sakura Street»',
                    category: 'restaurants',
                    date: '2025-02-10',
                    image: 'https://images.unsplash.com/photo-1553621042-f6e147245754?w=900&auto=format&fit=crop',
                    excerpt: 'Поке, рамен и фирменные спринг-роллы теперь доступны для быстрой доставки по Минску.',
                    content: '«Sakura Street» присоединился к FoodExpress: блюда готовят в отдельных упаковках для горячих и холодных позиций, а курьеры используют термосумки. Для новых гостей действует промокод SAKURA12 на заказ от 35 BYN.'
                },
                {
                    id: 3,
                    title: 'FoodExpress запускает дегустации для офисов',
                    category: 'corporate',
                    date: '2025-02-07',
                    image: 'https://images.unsplash.com/photo-1529042410759-befb1204b468?w=900&auto=format&fit=crop',
                    excerpt: 'Менеджер по работе с ресторанами соберёт сет из 6 блюд и привезёт дегустацию в офис бесплатно.',
                    content: 'Для команд от 15 человек стали доступны «офисные дегустации». Вы выбираете кухню, менеджер формирует сет, а курьер привозит блюда в удобное время. После дегустации можно подключить корпоративную подписку FoodExpress Plus и получить кешбэк на каждую доставку.'
                },
                {
                    id: 4,
                    title: 'Гид по экологичной доставке: как экономить на упаковке',
                    category: 'tips',
                    date: '2025-02-05',
                    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=800&auto=format&fit=crop',
                    excerpt: 'В приложении появились настройки: можно отключить приборы, выбрать эко-упаковку и получить бонусы.',
                    content: 'Каждый отказ от одноразовых приборов экономит до 0,5 BYN. Теперь в заказе можно включить «эко-упаковку» — многоразовые контейнеры, которые курьер заберёт позже. За каждую опцию начисляем по 2 бонусных рубля.'
                },
                {
                    id: 5,
                    title: 'Обновление приложения: трекинг курьера и смарт-оповещения',
                    category: 'product',
                    date: '2025-02-03',
                    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=900&auto=format&fit=crop',
                    excerpt: 'Появился трекинг курьера на карте и push-уведомления о задержке блюда из кухни.',
                    content: 'Мы учли ваши отзывы: теперь можно смотреть путь курьера в реальном времени, а когда ресторан задерживает подготовку, приложение предлагает бесплатную эспрессо-точку или промокод.'
                },
                {
                    id: 6,
                    title: 'Corporate Lunch Week: бонус 15% на обеды для команд',
                    category: 'corporate',
                    date: '2025-01-30',
                    image: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=700&auto=format&fit=crop',
                    excerpt: 'Компании, оформившие подписку FoodExpress Plus до 15 февраля, получают дополнительные бонусы на ланчи.',
                    content: 'В рамках Corporate Lunch Week корпоративные клиенты получают 15% кешбэк на ланчи между 12:00 и 16:00. Менеджер по работе с ресторанами поможет настроить меню по отделам и лимитам.'
                }
            ];
        } catch (error) {
            console.error('Ошибка загрузки новостей:', error);
            this.news = [];
        }
    }

    renderNews() {
        const container = document.getElementById('newsList');
        if (!container) return;

        let filteredNews = this.news;
        if (this.currentCategory !== 'all') {
            filteredNews = this.news.filter(item => item.category === this.currentCategory);
        }

        if (filteredNews.length === 0) {
            container.innerHTML = `
                <div class="alert alert-info">
                    <h5>Новостей пока нет</h5>
                    <p>Следите за обновлениями, скоро здесь появятся интересные новости!</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filteredNews.map(news => `
            <article class="card mb-4 reveal-on-scroll">
                <div class="row g-0">
                    <div class="col-md-4">
                        <img src="${news.image}" class="img-fluid rounded-start" alt="${news.title}" 
                             style="height: 100%; object-fit: cover;" onerror="this.src='/images/placeholder.svg'">
                    </div>
                    <div class="col-md-8">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-start mb-2">
                                <span class="badge bg-primary">${this.getCategoryName(news.category)}</span>
                                <small class="text-muted">${this.formatDate(news.date)}</small>
                            </div>
                            <h4 class="card-title" style="color: var(--primary-color);">${this.escapeHtml(news.title)}</h4>
                            <p class="card-text">${this.escapeHtml(news.excerpt)}</p>
                            <button class="btn btn-outline-primary btn-sm" onclick="newsPage.showNewsDetail(${news.id})">
                                Читать далее →
                            </button>
                        </div>
                    </div>
                </div>
            </article>
        `).join('');

        // Инициализируем анимации
        setTimeout(() => {
            document.querySelectorAll('.reveal-on-scroll').forEach(el => {
                if (!el.classList.contains('is-visible')) {
                    const observer = new IntersectionObserver((entries) => {
                        entries.forEach(entry => {
                            if (entry.isIntersecting) {
                                entry.target.classList.add('is-visible');
                                observer.unobserve(entry.target);
                            }
                        });
                    }, { threshold: 0.1 });
                    observer.observe(el);
                }
            });
        }, 100);
    }

    showNewsDetail(newsId) {
        const news = this.news.find(n => n.id === newsId);
        if (!news) return;

        const modal = document.createElement('div');
        modal.className = 'modal fade';
        modal.id = 'newsModal';
        modal.innerHTML = `
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">${this.escapeHtml(news.title)}</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="mb-3">
                            <span class="badge bg-primary me-2">${this.getCategoryName(news.category)}</span>
                            <small class="text-muted">${this.formatDate(news.date)}</small>
                        </div>
                        <img src="${news.image}" class="img-fluid rounded mb-3" alt="${news.title}" 
                             onerror="this.src='/images/placeholder.svg'">
                        <p class="lead">${this.escapeHtml(news.excerpt)}</p>
                        <div>${this.escapeHtml(news.content)}</div>
                    </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Закрыть</button>
                            <a href="/catalog" class="btn btn-primary">Выбрать блюда</a>
                        </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        const bsModal = new bootstrap.Modal(modal);
        bsModal.show();
        modal.addEventListener('hidden.bs.modal', () => modal.remove());
    }

    subscribeNewsletter() {
        const email = document.getElementById('newsletterEmail').value;
        if (!email) {
            this.showNotification('Введите email адрес', 'error');
            return;
        }

        // Здесь можно добавить отправку на сервер
        this.showNotification('Спасибо за подписку! Мы будем отправлять вам актуальные новости.', 'success');
        document.getElementById('newsletterForm').reset();
    }

    getCategoryName(category) {
        const names = {
            promotions: 'Акции и промокоды',
            restaurants: 'Новые рестораны',
            corporate: 'Корпоративный сервис',
            product: 'Обновления продукта',
            tips: 'Советы и подборки'
        };
        return names[category] || 'Новости';
    }

    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('be-BY', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showNotification(message, type = 'info') {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, type);
        } else {
            alert(message);
        }
    }
}

// Инициализация страницы новостей
const newsPage = new NewsPage();

