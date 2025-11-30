class LoginPage {
    constructor() {
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.checkAuth();
    }
    
    setupEventListeners() {
        document.getElementById('loginForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.login();
        });
        
        // Автозаполнение тестовых аккаунтов для демонстрации
        this.setupDemoAccounts();
    }
    
    async checkAuth() {
        try {
            const response = await fetch('/api/auth/user');
            if (response.ok) {
                // Пользователь уже авторизован, перенаправляем на главную
                window.location.href = '/';
            }
        } catch (error) {
            // Не авторизован, остаемся на странице логина
        }
    }
    
    async login() {
        const formData = new FormData(document.getElementById('loginForm'));
        const button = document.querySelector('#loginForm button');
        const buttonText = document.getElementById('loginButtonText');
        const spinner = document.getElementById('loginSpinner');
        
        // Показываем индикатор загрузки
        button.disabled = true;
        buttonText.textContent = 'Вход...';
        spinner.style.display = 'inline-block';
        
        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: formData.get('username'),
                    password: formData.get('password')
                })
            });
            
            if (response.ok) {
                const result = await response.json();
                this.showSuccess('Успешный вход!');
                
                // Перенаправление после успешного входа
                setTimeout(() => {
                    window.location.href = '/';
                }, 1000);
                
            } else {
                const error = await response.json();
                this.showError('Ошибка входа: ' + (error.message || 'Неверный логин или пароль'));
            }
        } catch (error) {
            console.error('Ошибка:', error);
            this.showError('Ошибка соединения с сервером');
        } finally {
            // Восстанавливаем кнопку
            button.disabled = false;
            buttonText.textContent = 'Войти';
            spinner.style.display = 'none';
        }
    }
    
    setupDemoAccounts() {
        // Добавляем быстрый доступ к тестовым аккаунтам
        document.addEventListener('click', (e) => {
            if (e.target.closest('.card-body small')) {
                const text = e.target.textContent;
                if (text.includes('Логин:')) {
                    const lines = text.split('\n');
                    const login = lines[1].replace('Логин:', '').trim();
                    const password = lines[2].replace('Пароль:', '').trim();
                    
                    document.getElementById('username').value = login;
                    document.getElementById('password').value = password;
                    
                    this.showInfo(`Заполнены данные для: ${login}`);
                }
            }
        });
    }
    
    showError(message) {
        // Создаем красивое уведомление об ошибке
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-danger alert-dismissible fade show mt-3';
        alertDiv.innerHTML = `
            <strong>Ошибка!</strong> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        const form = document.getElementById('loginForm');
        form.parentNode.insertBefore(alertDiv, form.nextSibling);
        
        // Автоматическое скрытие через 5 секунд
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.remove();
            }
        }, 5000);
    }
    
    showSuccess(message) {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-success alert-dismissible fade show mt-3';
        alertDiv.innerHTML = `
            <strong>Успех!</strong> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        const form = document.getElementById('loginForm');
        form.parentNode.insertBefore(alertDiv, form.nextSibling);
    }
    
    showInfo(message) {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-info alert-dismissible fade show mt-3';
        alertDiv.innerHTML = `
            <strong>Информация:</strong> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        
        const form = document.getElementById('loginForm');
        form.parentNode.insertBefore(alertDiv, form.nextSibling);
        
        setTimeout(() => {
            if (alertDiv.parentNode) {
                alertDiv.remove();
            }
        }, 3000);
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

// Инициализация страницы входа
const loginPage = new LoginPage();