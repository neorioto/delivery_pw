class ChatPage {
    constructor() {
        this.socket = io();
        this.currentUser = null;
        this.currentChat = null;
        this.typingTimer = null;
        this.isSending = false; // Флаг для предотвращения повторной отправки
        this.pendingMessages = new Map(); // Храним временные сообщения по ID
        this.init();
    }

    async init() {
        await this.checkAuth();
        this.setupSocketListeners();
        this.setupEventListeners();
        await this.loadChats();
    }

    async checkAuth() {
        try {
            const response = await fetch('/api/auth/user');
            if (response.ok) {
                this.currentUser = await response.json();
                this.socket.emit('register-user', this.currentUser.id);
                this.updateUI();
            } else {
                window.location.href = '/login';
            }
        } catch (error) {
            console.log('Пользователь не авторизован');
            window.location.href = '/login';
        }
    }

    setupSocketListeners() {
        this.socket.on('connect', () => {
            console.log('Подключено к серверу чата');
            if (this.currentUser) {
                this.socket.emit('register-user', this.currentUser.id);
            }
        });

        this.socket.on('new-message', (message) => {
            if (this.currentChat && message.chat_id === this.currentChat) {
                // Проверяем, не отображали ли мы уже это сообщение оптимистично
                const tempMessageId = this.pendingMessages.get(message.content);
                if (tempMessageId) {
                    const tempMessage = document.querySelector(`[data-temp-id="${tempMessageId}"]`);
                    if (tempMessage) {
                        tempMessage.remove();
                    }
                    this.pendingMessages.delete(message.content);
                }
                
                // Проверяем, не было ли это сообщение уже добавлено
                const container = document.getElementById('messagesContainer');
                const existingMessage = Array.from(container.children).find(
                    msg => msg.dataset.messageId === message.id?.toString()
                );
                
                if (!existingMessage) {
                    this.displayMessage(message);
                    this.scrollToBottom();
                }
            }
            // Обновляем список чатов, чтобы показать последнее сообщение
            this.loadChats({ skipAutoSelect: true });
        });

        this.socket.on('user-typing', (data) => {
            if (this.currentChat && data.userId !== this.currentUser.id) {
                this.showTypingIndicator(data.userName);
            }
        });

        this.socket.on('user-stop-typing', (data) => {
            this.hideTypingIndicator();
        });

        this.socket.on('notification', (data) => {
            if (data.type === 'new_message' && data.chatId !== this.currentChat) {
                this.showNotification(`Новое сообщение в чате`);
            }
        });

        this.socket.on('error', (data) => {
            this.showError(data.message);
        });
    }

    setupEventListeners() {
        document.getElementById('newChatBtn').addEventListener('click', () => {
            this.createNewChat();
        });

        document.getElementById('confirmNewChat').addEventListener('click', () => {
            this.confirmNewChat();
        });

        const messageInput = document.getElementById('messageInput');
        messageInput.addEventListener('input', () => {
            this.handleTyping();
        });

        messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendMessage();
            }
        });

        document.getElementById('sendMessageBtn').addEventListener('click', () => {
            this.sendMessage();
        });

        const groupChatSwitch = document.getElementById('groupChatMode');
        if (groupChatSwitch) {
            groupChatSwitch.addEventListener('change', (event) => {
                this.toggleGroupChatMode(event.target.checked);
            });
        }
    }

    async loadChats(options = {}) {
        try {
            const response = await fetch('/api/chats');
            const chats = await response.json();
            this.renderChats(chats);

            if (!options.skipAutoSelect && !this.currentChat && chats.length > 0) {
                const firstChat = chats[0];
                await this.selectChat(firstChat.id, this.escapeHtml(firstChat.name || 'Чат с менеджером'), { skipRefresh: true });
            }
        } catch (error) {
            console.error('Ошибка загрузки чатов:', error);
            this.showError('Ошибка загрузки чатов');
        }
    }

    renderChats(chats) {
        const container = document.getElementById('chatsList');

        if (chats.length === 0) {
            container.innerHTML = `
                <div class="text-center text-muted py-4">
                    <i class="bi bi-chat" style="font-size: 2rem;"></i>
                    <p class="mt-2">У вас пока нет чатов</p>
                    <button class="btn btn-sm btn-outline-primary" onclick="chatPage.createNewChat()">
                        Создать первый чат
                    </button>
                </div>
            `;
            return;
        }

        container.innerHTML = chats.map(chat => `
            <div class="chat-item ${chat.id === this.currentChat ? 'active' : ''}" 
                 onclick="chatPage.selectChat(${chat.id}, '${this.escapeHtml(chat.name || 'Чат с менеджером')}')">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <div class="fw-bold">${this.escapeHtml(chat.name || 'Чат с менеджером')}</div>
                        ${chat.type === 'group' ? '<span class="badge bg-info bg-opacity-75 mt-1">Групповой чат</span>' : ''}
                    </div>
                    ${chat.unread_count > 0 ? `<span class="unread-badge">${chat.unread_count}</span>` : ''}
                </div>
                <div class="text-muted small mt-1">
                    ${chat.last_message ? this.escapeHtml(chat.last_message.substring(0, 50)) + (chat.last_message.length > 50 ? '...' : '') : 'Нет сообщений'}
                </div>
                <div class="text-muted small mt-1">
                    ${chat.last_message_time ? this.formatDateTime(chat.last_message_time) : ''}
                </div>
            </div>
        `).join('');
    }

    async selectChat(chatId, chatName, options = {}) {
        this.currentChat = chatId;
        document.getElementById('currentChatName').textContent = chatName;

        const messageInput = document.getElementById('messageInput');
        const sendButton = document.getElementById('sendMessageBtn');

        messageInput.disabled = false;
        sendButton.disabled = false;

        this.socket.emit('join-chat', chatId);
        await this.loadMessages(chatId);
        await this.loadChatParticipants(chatId);
        if (!options.skipRefresh) {
            this.loadChats({ skipAutoSelect: true }); // Обновляем список чатов, чтобы сбросить непрочитанные
        }

        // Фокус на поле ввода
        messageInput.focus();
    }

    async loadMessages(chatId) {
        try {
            const response = await fetch(`/api/chats/${chatId}/messages`);
            const messages = await response.json();
            this.renderMessages(messages);
            this.scrollToBottom();
        } catch (error) {
            console.error('Ошибка загрузки сообщений:', error);
            this.showError('Ошибка загрузки сообщений');
        }
    }

    async loadChatParticipants(chatId) {
        try {
            const response = await fetch(`/api/chats/${chatId}/participants`);
            const participants = await response.json();
            this.renderChatParticipants(participants);
        } catch (error) {
            console.error('Ошибка загрузки участников:', error);
        }
    }

    renderChatParticipants(participants) {
        const container = document.getElementById('chatParticipants');
        const participantsList = participants.map(p =>
            `${p.first_name || p.username} (${p.role_name})`
        ).join(', ');

        container.textContent = `Участники: ${participantsList}`;
    }

    renderMessages(messages) {
        const container = document.getElementById('messagesContainer');
        container.innerHTML = messages.map(message => `
            <div class="message ${message.user_id === this.currentUser.id ? 'own' : ''}">
                <div class="message-header">
                    <span class="message-sender">${this.escapeHtml(message.first_name || message.username)}</span>
                    <span class="message-time">${this.formatDateTime(message.sent_at)}</span>
                </div>
                <div class="message-content">${this.escapeHtml(message.content)}</div>
            </div>
        `).join('');
    }

    displayMessage(message) {
        const container = document.getElementById('messagesContainer');
        if (!container) return;
        
        // Проверяем, не было ли это сообщение уже добавлено (для реальных сообщений с ID)
        if (message.id) {
            const existingMessage = Array.from(container.children).find(
                msg => msg.dataset.messageId === message.id.toString()
            );
            if (existingMessage) {
                return; // Сообщение уже отображено
            }
        }
        
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${message.user_id === this.currentUser.id ? 'own' : ''}`;
        
        if (message.temp && message.tempId) {
            messageDiv.dataset.temp = 'true';
            messageDiv.dataset.tempId = message.tempId;
        }
        
        if (message.id) {
            messageDiv.dataset.messageId = message.id.toString();
        }

        const senderName = this.escapeHtml(
            (message.user && (message.user.first_name || message.user.username)) ||
            message.first_name ||
            message.username ||
            'Пользователь'
        );

        messageDiv.innerHTML = `
            <div class="message-header">
                <span class="message-sender">${senderName}</span>
                <span class="message-time">${this.formatDateTime(message.sent_at)}</span>
            </div>
            <div class="message-content">${this.escapeHtml(message.content)}</div>
        `;
        container.appendChild(messageDiv);
    }

    async sendMessage() {
        // Защита от повторной отправки
        if (this.isSending) {
            return;
        }

        if (!this.currentChat || !this.currentUser) {
            this.showError('Выберите чат для отправки сообщения');
            return;
        }

        const input = document.getElementById('messageInput');
        const content = input.value.trim();

        if (!content) {
            this.showError('Введите текст сообщения');
            return;
        }

        // Устанавливаем флаг отправки
        this.isSending = true;

        const payload = {
            chatId: this.currentChat,
            userId: this.currentUser.id,
            content: content,
            isManager: this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin'
        };

        // Очищаем поле ввода сразу
        input.value = '';
        this.stopTyping();

        // Генерируем уникальный ID для временного сообщения
        const tempMessageId = `temp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        // Сохраняем связь между контентом и временным ID
        this.pendingMessages.set(content, tempMessageId);

        // Оптимистично показываем сообщение
        const tempMessage = {
            chat_id: this.currentChat,
            user_id: this.currentUser.id,
            user: {
                first_name: this.currentUser.first_name,
                username: this.currentUser.username
            },
            sent_at: new Date().toISOString(),
            content,
            temp: true,
            tempId: tempMessageId
        };
        
        this.displayMessage(tempMessage);
        this.scrollToBottom();

        // Отправляем через Socket.IO
        this.socket.emit('send-message', payload);

        // Сбрасываем флаг через небольшую задержку
        setTimeout(() => {
            this.isSending = false;
        }, 500);
    }

    handleTyping() {
        if (!this.currentChat) return;

        this.socket.emit('typing-start', {
            chatId: this.currentChat,
            userId: this.currentUser.id,
            userName: this.currentUser.first_name || this.currentUser.username
        });

        clearTimeout(this.typingTimer);
        this.typingTimer = setTimeout(() => {
            this.stopTyping();
        }, 1000);
    }

    stopTyping() {
        if (!this.currentChat) return;

        this.socket.emit('typing-stop', {
            chatId: this.currentChat,
            userId: this.currentUser.id
        });
    }

    showTypingIndicator(userName) {
        const indicator = document.getElementById('typingIndicator');
        indicator.textContent = `${userName} печатает...`;
        indicator.style.display = 'block';
    }

    hideTypingIndicator() {
        const indicator = document.getElementById('typingIndicator');
        indicator.style.display = 'none';
    }

    async createNewChat() {
        try {
            const managersResponse = await fetch('/api/chats/managers');
            if (!managersResponse.ok) {
                throw new Error('Не удалось загрузить менеджеров');
            }
            const managers = await managersResponse.json();

            let clients = [];
            if (this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin') {
                const clientsResponse = await fetch('/api/chats/clients');
                if (clientsResponse.ok) {
                    clients = await clientsResponse.json();
                }
            }

            this.prepareChatModal({ managers, clients });

            const modal = new bootstrap.Modal(document.getElementById('newChatModal'));
            modal.show();
        } catch (error) {
            console.error('Ошибка подготовки модального окна:', error);
            this.showError('Не удалось открыть форму создания чата');
        }
    }

    prepareChatModal({ managers, clients }) {
        const personalSection = document.getElementById('personalChatSection');
        const managersContainer = document.getElementById('managersList');
        const groupToggle = document.getElementById('groupChatToggle');
        const groupSection = document.getElementById('groupChatSection');
        const groupSwitch = document.getElementById('groupChatMode');
        const clientsContainer = document.getElementById('clientsList');
        const managersGroupContainer = document.getElementById('managersListGroup');

        document.getElementById('chatTopic').value = '';
        const groupNameInput = document.getElementById('groupChatName');
        if (groupNameInput) {
            groupNameInput.value = '';
        }
        if (groupSwitch) {
            groupSwitch.checked = false;
        }
        if (groupSection) {
            groupSection.style.display = 'none';
        }
        if (personalSection) {
            personalSection.style.display = 'block';
        }

        if (managersContainer) {
            if (managers.length === 0) {
                managersContainer.innerHTML = '<p class="text-muted text-center">Нет доступных менеджеров</p>';
            } else {
                managersContainer.innerHTML = managers.map(manager => `
                    <div class="form-check">
                        <input class="form-check-input" type="radio" name="selectedManager" 
                               value="${manager.id}" id="manager-${manager.id}">
                        <label class="form-check-label" for="manager-${manager.id}">
                            ${manager.first_name || ''} ${manager.last_name || ''} 
                            <small class="text-muted">(${manager.email})</small>
                        </label>
                    </div>
                `).join('');
            }
        }

        if (groupToggle) {
            const isManager = this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin';
            groupToggle.style.display = isManager ? 'block' : 'none';
        }

        if (clientsContainer) {
            clientsContainer.innerHTML = clients.length === 0
                ? '<p class="text-muted text-center">Клиенты не найдены</p>'
                : clients.map(client => `
                    <div class="form-check">
                        <input class="form-check-input" type="checkbox" name="selectedClients" 
                               value="${client.id}" id="client-${client.id}">
                        <label class="form-check-label" for="client-${client.id}">
                            ${client.first_name || ''} ${client.last_name || ''} 
                            <small class="text-muted">${client.email}</small>
                        </label>
                    </div>
                `).join('');
        }

        if (managersGroupContainer) {
            managersGroupContainer.innerHTML = managers
                .filter(manager => manager.id !== this.currentUser.id)
                .map(manager => `
                    <div class="form-check">
                        <input class="form-check-input" type="checkbox" name="selectedManagersGroup" 
                               value="${manager.id}" id="manager-group-${manager.id}">
                        <label class="form-check-label" for="manager-group-${manager.id}">
                            ${manager.first_name || ''} ${manager.last_name || ''} 
                            <small class="text-muted">${manager.email}</small>
                        </label>
                    </div>
                `).join('');

            if (managersGroupContainer.innerHTML.trim() === '') {
                managersGroupContainer.innerHTML = '<p class="text-muted text-center">Другие менеджеры не найдены</p>';
            }
        }
    }

    toggleGroupChatMode(isGroupMode) {
        const personalSection = document.getElementById('personalChatSection');
        const groupSection = document.getElementById('groupChatSection');

        if (personalSection) {
            personalSection.style.display = isGroupMode ? 'none' : 'block';
        }
        if (groupSection) {
            groupSection.style.display = isGroupMode ? 'block' : 'none';
        }
    }

    async confirmNewChat() {
        const isManager = this.currentUser.role_name === 'manager' || this.currentUser.role_name === 'admin';
        const isGroupMode = isManager && document.getElementById('groupChatMode')?.checked;
        const chatTopic = document.getElementById('chatTopic').value.trim();
        let participantIds = [];
        let chatName = chatTopic || 'Чат с менеджером';

        if (isGroupMode) {
            const selectedClients = Array.from(document.querySelectorAll('input[name="selectedClients"]:checked'))
                .map(input => parseInt(input.value, 10));
            const selectedManagers = Array.from(document.querySelectorAll('input[name="selectedManagersGroup"]:checked'))
                .map(input => parseInt(input.value, 10));

            participantIds = [...selectedClients, ...selectedManagers];

            if (participantIds.length === 0) {
                this.showError('Выберите хотя бы одного участника для группового чата');
                return;
            }

            const groupNameValue = document.getElementById('groupChatName').value.trim();
            chatName = chatTopic || groupNameValue || 'Групповой чат';
        } else {
            const selectedManager = document.querySelector('input[name="selectedManager"]:checked');
            if (!selectedManager) {
                this.showError('Пожалуйста, выберите менеджера');
                return;
            }
            participantIds = [parseInt(selectedManager.value, 10)];
            chatName = chatTopic || 'Чат с менеджером';
        }

        try {
            const response = await fetch('/api/chats', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    participantIds,
                    name: chatName
                })
            });

            if (response.ok) {
                const result = await response.json();
                const modal = bootstrap.Modal.getInstance(document.getElementById('newChatModal'));
                modal.hide();

                document.getElementById('chatTopic').value = '';
                const groupNameInput = document.getElementById('groupChatName');
                if (groupNameInput) {
                    groupNameInput.value = '';
                }

                await this.selectChat(result.chat.id, result.chat.name);
                this.showSuccess(isGroupMode ? 'Групповой чат создан' : 'Чат успешно создан');
            } else {
                const error = await response.json();
                this.showError('Ошибка создания чата: ' + error.error);
            }
        } catch (error) {
            console.error('Ошибка создания чата:', error);
            this.showError('Ошибка соединения с сервером');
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
                document.querySelectorAll('.manager-only').forEach(el => {
                    el.style.display = 'block';
                });
            }
        }
    }

    formatDateTime(dateString) {
        if (!dateString) {
            return '';
        }
        return new Date(dateString).toLocaleString('be-BY', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    scrollToBottom() {
        const container = document.getElementById('messagesContainer');
        container.scrollTop = container.scrollHeight;
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    showNotification(message) {
        if (typeof window.showNotification === 'function') {
            window.showNotification(message, 'info');
        } else {
            console.log('Notification:', message);
        }
    }

    showError(message) {
        alert('Ошибка: ' + message);
    }

    showSuccess(message) {
        alert('Успех: ' + message);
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

// Инициализация страницы чата
const chatPage = new ChatPage();