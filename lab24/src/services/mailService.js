// Имитация отправки email-уведомлений (без внешнего SMTP).
const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
fs.mkdirSync(LOG_DIR, { recursive: true });
const MAIL_LOG = path.join(LOG_DIR, 'mail.log');

function send(to, subject, text = '') {
    const line = `[${new Date().toISOString()}] To: ${to} | ${subject}${text ? ' | ' + text : ''}`;
    fs.appendFileSync(MAIL_LOG, line + '\n');
    console.log(`[SERVICE] Email отправлен: ${to} (${subject})`);
}

module.exports = { send, MAIL_LOG };
