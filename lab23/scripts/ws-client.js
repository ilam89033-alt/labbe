// Простой WebSocket-клиент для демонстрации уведомлений сервиса.
const WebSocket = require('ws');

const url = process.argv[2] || 'ws://127.0.0.1:3001';
const seconds = Number(process.argv[3] || 8);

console.log(`[WS] Подключаюсь к ${url}`);
const ws = new WebSocket(url);

ws.on('open', () => console.log('[WS] Подключен'));
ws.on('message', (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.type === 'hello') {
        console.log(`[WS] ${msg.message}`);
    } else {
        console.log(`[WS] ${msg.operation}: ${JSON.stringify(msg.document)}`);
    }
});
ws.on('error', (err) => {
    console.error('[WS] Ошибка:', err.message);
    process.exitCode = 1;
});

setTimeout(() => {
    ws.close();
    console.log('[WS] Отключен');
}, seconds * 1000);
