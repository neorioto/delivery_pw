class RegisterPage {
    constructor() {
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.checkAuth();
    }

    setupEventListeners() {
        const form = document.getElementById('registerForm');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.register();
            });
        }

        // Валидация пароля в реальном времени
        const confirmPasswordInput = document.getElementById('confirmPassword');
        if (confirmPasswordInput) {
            confirmPasswordInput.addEventListener('input', () => {
                this.validatePassword();
            });
        }

        const passwordInput = document.getElementById('password');
        if (passwordInput) {
            passwordInput.addEventListener('input', () => {
                this.validatePassword();
            });
        }

        // Форматирование телефона
        const phoneInput = document.getElementById('phone');
        if (phoneInput) {
            phoneInput.addEventListener('input', (e) => {
                this.formatPhoneNumber(e.target);
            });
            phoneInput.addEventListener('blur', (e) => {
                this.formatPhoneNumber(e.target);
            });
        }
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/user');
            if (response.ok) {
                // Пользователь уже авторизован, перенаправляем на главную
                window.location.href = '/';
            }
        } catch (error) {
            // Не авторизован, остаемся на странице регистрации
        }
    }

    validatePassword() {
        const passwordField = document.getElementById('password');
        const confirmField = document.getElementById('confirmPassword');

        if (!passwordField || !confirmField) {
            return;
        }

        const password = passwordField.value.trim();
        const confirmPassword = confirmField.value.trim();

        passwordField.value = password;
        confirmField.value = confirmPassword;

        if (confirmPassword && password !== confirmPassword) {
            confirmField.classList.add('is-invalid');
            confirmField.classList.remove('is-valid');
        } else if (confirmPassword) {
            confirmField.classList.remove('is-invalid');
            confirmField.classList.add('is-valid');
        } else {
            confirmField.classList.remove('is-invalid', 'is-valid');
        }
    }

    formatPhoneNumber(input) {
        if (!input) return;

        let digits = input.value.replace(/\D/g, '');

        if (!digits) {
            input.value = '';
            return;
        }

        if (digits.startsWith('375')) {
            digits = digits.substring(3);
        } else if (digits.startsWith('80')) {
            digits = digits.substring(2);
        } else if (digits.startsWith('0')) {
            digits = digits.substring(1);
        }

        digits = digits.substring(0, 9);

        let formatted = '+375';

        if (digits.length > 0) {
            formatted += ' (' + digits.substring(0, Math.min(2, digits.length));
        }

        if (digits.length >= 2) {
            formatted += ')' + (digits.length > 2 ? ' ' : '');
        }

        if (digits.length > 2) {
            formatted += digits.substring(2, Math.min(5, digits.length));
        }

        if (digits.length > 5) {
            formatted += '-' + digits.substring(5, Math.min(7, digits.length));
        }

        if (digits.length > 7) {
            formatted += '-' + digits.substring(7, 9);
        }

        input.value = formatted;
    }

    async register() {
        // Проверка согласия с условиями
        if (!document.getElementById('agreeTerms').checked) {
            this.showError('Необходимо согласиться с условиями использования');
            return;
        }

        // Проверка паролей
        const passwordInput = document.getElementById('password');
        const confirmPasswordInput = document.getElementById('confirmPassword');

        if (!passwordInput || !confirmPasswordInput) {
            return;
        }

        const password = passwordInput.value.trim();
        const confirmPassword = confirmPasswordInput.value.trim();

        passwordInput.value = password;
        confirmPasswordInput.value = confirmPassword;

        if (password !== confirmPassword) {
            this.showError('Пароли не совпадают');
            return;
        }

        if (password.length < 6) {
            this.showError('Пароль должен содержать не менее 6 символов');
            return;
        }

        const formElement = document.getElementById('registerForm');
        const formData = new FormData(formElement);
        const payload = {
            username: (formData.get('username') || '').trim(),
            email: (formData.get('email') || '').trim(),
            password: (formData.get('password') || '').trim(),
            firstName: (formData.get('firstName') || '').trim(),
            lastName: (formData.get('lastName') || '').trim(),
            phone: (formData.get('phone') || '').trim()
        };

        const validationError = this.validateForm(payload);
        if (validationError) {
            this.showError(validationError);
            return;
        }

        const normalizedPhone = this.normalizePhone(payload.phone);

        const button = document.querySelector('#registerForm button');
        const buttonText = document.getElementById('registerButtonText');
        const spinner = document.getElementById('registerSpinner');

        // Показываем индикатор загрузки
        button.disabled = true;
        buttonText.textContent = 'Регистрация...';
        spinner.style.display = 'inline-block';

        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    username: payload.username,
                    email: payload.email.toLowerCase(),
                    password: payload.password,
                    firstName: payload.firstName || null,
                    lastName: payload.lastName || null,
                    phone: normalizedPhone || null
                })
            });

            if (response.ok) {
                const result = await response.json();
                this.showSuccess('Регистрация успешна! Теперь вы можете войти в систему.');

                // Перенаправление на страницу входа
                setTimeout(() => {
                    window.location.href = '/login';
                }, 2000);

            } else {
                const error = await response.json();
                this.showError('Ошибка регистрации: ' + error.error);
            }
        } catch (error) {
            console.error('Ошибка:', error);
            this.showError('Ошибка соединения с сервером');
        } finally {
            // Восстанавливаем кнопку
            button.disabled = false;
            buttonText.textContent = 'Зарегистрироваться';
            spinner.style.display = 'none';
        }
    }

    normalizePhone(phone) {
        if (!phone) return '';
        let digits = phone.replace(/\D/g, '');

        if (!digits) return '';

        if (digits.startsWith('375')) {
            digits = digits.substring(3);
        } else if (digits.startsWith('80')) {
            digits = digits.substring(2);
        } else if (digits.length === 9) {
            // already local without code
        } else {
            return '';
        }

        digits = digits.substring(0, 9);

        if (digits.length !== 9) {
            return '';
        }

        return '+375' + digits;
    }

    validateForm(data) {
        const usernameRegex = /^[A-Za-zА-Яа-я0-9_]{3,30}$/;
        if (!usernameRegex.test(data.username)) {
            return 'Логин может содержать 3-30 символов: буквы, цифры и подчёркивания.';
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailPattern.test(data.email)) {
            return 'Укажите корректный адрес электронной почты.';
        }

        const passwordRegex = /^(?=.*[A-Za-zА-Яа-я])(?=.*\d)[A-Za-zА-Яа-я\d!@#$%^&*()_+\-|=]{8,64}$/;
        if (!passwordRegex.test(data.password)) {
            return 'Пароль должен содержать от 8 символов, включать буквы и цифры.';
        }

        const nameRegex = /^[A-Za-zА-Яа-яЁё' -]+$/u;

        if (data.firstName) {
            if (data.firstName.length < 2) {
                return 'Имя должно содержать не менее 2 символов.';
            }
            if (!nameRegex.test(data.firstName)) {
                return 'Имя может содержать только буквы, пробелы, апостроф и дефис.';
            }
        }

        if (data.lastName) {
            if (data.lastName.length < 2) {
                return 'Фамилия должна содержать не менее 2 символов.';
            }
            if (!nameRegex.test(data.lastName)) {
                return 'Фамилия может содержать только буквы, пробелы, апостроф и дефис.';
            }
        }

        if (data.phone) {
            const normalizedPhone = this.normalizePhone(data.phone);
            if (!normalizedPhone) {
                return 'Укажите белорусский номер телефона в формате +375 XX XXX-XX-XX.';
            }

            const operatorCode = normalizedPhone.substring(4, 6);
            const allowedCodes = ['17', '25', '29', '33', '44'];
            if (!allowedCodes.includes(operatorCode)) {
                return 'Код оператора должен быть 17, 25, 29, 33 или 44.';
            }
        }

        return null;
    }

    showError(message) {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-danger alert-dismissible fade show mt-3';
        alertDiv.innerHTML = `
            <strong>Ошибка!</strong> ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;

        const form = document.getElementById('registerForm');
        form.parentNode.insertBefore(alertDiv, form.nextSibling);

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

        const form = document.getElementById('registerForm');
        form.parentNode.insertBefore(alertDiv, form.nextSibling);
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

function agreeWithTerms() {
    const modalAgreeCheckbox = document.getElementById('modalAgree');
    if (modalAgreeCheckbox && !modalAgreeCheckbox.checked) {
        registerPage.showError('Пожалуйста, подтвердите, что вы ознакомились с условиями.');
        return;
    }

    document.getElementById('agreeTerms').checked = true;
    const modal = bootstrap.Modal.getInstance(document.getElementById('termsModal'));
    modal.hide();
    registerPage.showSuccess('Условия приняты!');
}

// Инициализация страницы регистрации
const registerPage = new RegisterPage();