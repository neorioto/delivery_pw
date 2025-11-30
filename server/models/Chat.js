const { query } = require('../config/database');

class Chat {
    static async create(chatData) {
        const { name, type, created_by } = chatData;
        
        const result = await query(
            'INSERT INTO chats (name, type, created_by) VALUES ($1, $2, $3) RETURNING *',
            [name, type, created_by]
        );
        
        return result.rows[0];
    }

    static async addParticipant(chatId, userId) {
        const result = await query(
            'INSERT INTO chat_participants (chat_id, user_id) VALUES ($1, $2) RETURNING *',
            [chatId, userId]
        );
        
        return result.rows[0];
    }

    static async getUserChats(userId) {
        const result = await query(
            `SELECT DISTINCT c.*, 
                    (SELECT content FROM messages WHERE chat_id = c.id ORDER BY sent_at DESC LIMIT 1) as last_message,
                    (SELECT sent_at FROM messages WHERE chat_id = c.id ORDER BY sent_at DESC LIMIT 1) as last_message_time,
                    (SELECT COUNT(*) FROM messages m WHERE m.chat_id = c.id AND m.user_id != $1 AND m.is_read = false) as unread_count
             FROM chats c
             JOIN chat_participants cp ON c.id = cp.chat_id
             WHERE cp.user_id = $1
             ORDER BY last_message_time DESC NULLS LAST`,
            [userId]
        );
        
        return result.rows;
    }

    static async getMessages(chatId) {
        const result = await query(
            `SELECT m.*, u.username, u.first_name, u.last_name, u.role_name
             FROM messages m
             JOIN (SELECT u.id, u.username, u.first_name, u.last_name, r.name as role_name 
                   FROM users u JOIN roles r ON u.role_id = r.id) u ON m.user_id = u.id
             WHERE m.chat_id = $1
             ORDER BY m.sent_at ASC`,
            [chatId]
        );
        
        return result.rows;
    }

    static async createMessage(messageData) {
        const { chat_id, user_id, content, message_type = 'text' } = messageData;
        
        const result = await query(
            'INSERT INTO messages (chat_id, user_id, content, message_type) VALUES ($1, $2, $3, $4) RETURNING *',
            [chat_id, user_id, content, message_type]
        );
        
        return result.rows[0];
    }

    static async markAsRead(chatId, userId) {
        // Сначала обновляем сообщения
        await query(
            'UPDATE messages SET is_read = true WHERE chat_id = $1 AND user_id != $2 AND is_read = false',
            [chatId, userId]
        );
        
        // Затем получаем количество обновленных сообщений
        const result = await query(
            'SELECT COUNT(*) as count FROM messages WHERE chat_id = $1 AND user_id != $2 AND is_read = true',
            [chatId, userId]
        );
        
        return parseInt(result.rows[0].count);
    }

    static async getParticipants(chatId) {
        const result = await query(
            `SELECT u.id, u.username, u.first_name, u.last_name, u.email, r.name as role_name
             FROM chat_participants cp
             JOIN users u ON cp.user_id = u.id
             JOIN roles r ON u.role_id = r.id
             WHERE cp.chat_id = $1`,
            [chatId]
        );
        
        return result.rows;
    }

    static async findById(chatId) {
        const result = await query('SELECT * FROM chats WHERE id = $1', [chatId]);
        return result.rows[0];
    }
}

module.exports = Chat;