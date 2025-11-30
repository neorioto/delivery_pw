class UsersManager {
    constructor() {
        this.users = [];
        this.roles = [];
        this.currentUser = null;
        this.editModal = null;
        this.filters = {
            role: 'all',
            status: 'all',
            search: ''
        };
    }

    async init() {
        await this.checkAuth();
        this.setupEventListeners();
        await this.loadRoles();
        await this.loadUsers();
        this.updateUI();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/current');
            if (response.ok) {
                this.currentUser = await response.json();
                if (this.currentUser.role_name !== 'admin') {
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
        document.getElementById('refreshBtn').addEventListener('click', () => this.loadUsers());
        document.getElementById('roleFilter').addEventListener('change', (e) => {
            this.filters.role = e.target.value;
            this.renderUsers();
        });
        document.getElementById('statusFilter').addEventListener('change', (e) => {
            this.filters.status = e.target.value;
            this.renderUsers();
        });
        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.filters.search = e.target.value.toLowerCase();
            this.renderUsers();
        });
        document.getElementById('saveUserBtn').addEventListener('click', () => this.saveUser());

        this.editModal = new bootstrap.Modal(document.getElementById('editUserModal'));
    }

    async loadRoles() {
        try {
            const response = await fetch('/api/users/roles');
            if (response.ok) {
                this.roles = await response.json();
                this.populateRoleSelect();
            }
        } catch (error) {
            console.error('Ошибка загрузки ролей:', error);
        }
    }

    populateRoleSelect() {
        const select = document.getElementById('editRole');
        select.innerHTML = '<option value="">Выберите роль</option>';
        this.roles.forEach(role => {
            const option = document.createElement('option');
            option.value = role.id;
            option.textContent = role.name === 'admin' ? 'Администратор' : 
                                role.name === 'manager' ? 'Менеджер' : 'Клиент';
            select.appendChild(option);
        });
    }

    async loadUsers() {
        try {
            const response = await fetch('/api/users');
            if (response.ok) {
                this.users = await response.json();
                this.renderUsers();
            } else {
                throw new Error('Не удалось загрузить пользователей');
            }
        } catch (error) {
            console.error('Ошибка загрузки пользователей:', error);
            document.getElementById('usersList').innerHTML = 
                '<div class="alert alert-danger">Не удалось загрузить пользователей</div>';
        }
    }

    renderUsers() {
        let filteredUsers = this.users;

        // Фильтр по роли
        if (this.filters.role !== 'all') {
            filteredUsers = filteredUsers.filter(u => u.role_name === this.filters.role);
        }

        // Фильтр по статусу
        if (this.filters.status === 'active') {
            filteredUsers = filteredUsers.filter(u => u.is_active);
        } else if (this.filters.status === 'inactive') {
            filteredUsers = filteredUsers.filter(u => !u.is_active);
        }

        // Поиск
        if (this.filters.search) {
            const search = this.filters.search;
            filteredUsers = filteredUsers.filter(u => 
                (u.first_name && u.first_name.toLowerCase().includes(search)) ||
                (u.last_name && u.last_name.toLowerCase().includes(search)) ||
                (u.email && u.email.toLowerCase().includes(search)) ||
                (u.phone && u.phone.includes(search)) ||
                (u.username && u.username.toLowerCase().includes(search))
            );
        }

        if (filteredUsers.length === 0) {
            document.getElementById('usersList').innerHTML = 
                '<div class="alert alert-info">Пользователи не найдены</div>';
            return;
        }

        const table = `
            <table class="table table-hover">
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>Имя</th>
                        <th>Email</th>
                        <th>Телефон</th>
                        <th>Роль</th>
                        <th>Статус</th>
                        <th>Дата регистрации</th>
                        <th>Действия</th>
                    </tr>
                </thead>
                <tbody>
                    ${filteredUsers.map(user => this.renderUserRow(user)).join('')}
                </tbody>
            </table>
        `;
        document.getElementById('usersList').innerHTML = table;
    }

    renderUserRow(user) {
        const roleName = user.role_name === 'admin' ? 'Администратор' : 
                        user.role_name === 'manager' ? 'Менеджер' : 'Клиент';
        const statusBadge = user.is_active ? 
            '<span class="badge bg-success">Активен</span>' : 
            '<span class="badge bg-secondary">Неактивен</span>';
        const date = new Date(user.created_at).toLocaleDateString('ru-RU');
        const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
        const isCurrentUser = user.id === this.currentUser.id;

        return `
            <tr>
                <td>${user.id}</td>
                <td>${fullName}</td>
                <td>${user.email || '-'}</td>
                <td>${user.phone || '-'}</td>
                <td>${roleName}</td>
                <td>${statusBadge}</td>
                <td>${date}</td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="usersManager.editUser(${user.id})" ${isCurrentUser ? 'disabled' : ''}>
                        <i class="bi bi-pencil"></i>
                    </button>
                    ${!isCurrentUser ? `
                        <button class="btn btn-sm btn-danger" onclick="usersManager.deleteUser(${user.id})">
                            <i class="bi bi-trash"></i>
                        </button>
                    ` : ''}
                </td>
            </tr>
        `;
    }

    async editUser(userId) {
        const user = this.users.find(u => u.id === userId);
        if (!user) return;

        document.getElementById('editUserId').value = user.id;
        document.getElementById('editFirstName').value = user.first_name || '';
        document.getElementById('editLastName').value = user.last_name || '';
        document.getElementById('editEmail').value = user.email || '';
        document.getElementById('editPhone').value = user.phone || '';
        document.getElementById('editRole').value = user.role_id;
        document.getElementById('editIsActive').checked = user.is_active;

        this.editModal.show();
    }

    async saveUser() {
        const userId = document.getElementById('editUserId').value;
        const data = {
            first_name: document.getElementById('editFirstName').value.trim(),
            last_name: document.getElementById('editLastName').value.trim(),
            email: document.getElementById('editEmail').value.trim(),
            phone: document.getElementById('editPhone').value.trim(),
            role_id: parseInt(document.getElementById('editRole').value),
            is_active: document.getElementById('editIsActive').checked
        };

        try {
            const response = await fetch(`/api/users/${userId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });

            if (response.ok) {
                this.editModal.hide();
                await this.loadUsers();
                this.showSuccess('Пользователь успешно обновлен');
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Не удалось обновить пользователя');
            }
        } catch (error) {
            console.error('Ошибка обновления пользователя:', error);
            this.showError(error.message);
        }
    }

    async deleteUser(userId) {
        if (!confirm('Вы уверены, что хотите деактивировать этого пользователя?')) {
            return;
        }

        try {
            const response = await fetch(`/api/users/${userId}`, {
                method: 'DELETE'
            });

            if (response.ok) {
                await this.loadUsers();
                this.showSuccess('Пользователь деактивирован');
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Не удалось удалить пользователя');
            }
        } catch (error) {
            console.error('Ошибка удаления пользователя:', error);
            this.showError(error.message);
        }
    }

    updateUI() {
        // Обновление навигации уже выполняется в app.js
        // Но нужно убедиться, что app.js инициализирован
        if (window.app && window.app.currentUser) {
            window.app.updateNavigation();
        }
    }

    showSuccess(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-success alert-dismissible fade show position-fixed top-0 start-50 translate-middle-x mt-3';
        alert.style.zIndex = '9999';
        alert.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        document.body.appendChild(alert);
        setTimeout(() => alert.remove(), 3000);
    }

    showError(message) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger alert-dismissible fade show position-fixed top-0 start-50 translate-middle-x mt-3';
        alert.style.zIndex = '9999';
        alert.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        `;
        document.body.appendChild(alert);
        setTimeout(() => alert.remove(), 5000);
    }
}

const usersManager = new UsersManager();
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => usersManager.init());
} else {
    usersManager.init();
}

