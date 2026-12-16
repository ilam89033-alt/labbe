// Общие константы и форматтеры для лабораторной работы №18 (модуль os).

const GROUP = 'ББМО-01-23';

// Секунды -> "3 ч 25 мин 12 сек".
function formatUptime(seconds) {
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const secs = total % 60;

    const parts = [];
    if (hours) parts.push(`${hours} ч`);
    if (hours || minutes) parts.push(`${minutes} мин`);
    parts.push(`${secs} сек`);
    return parts.join(' ');
}

// Байты -> гигабайты с двумя знаками.
function formatGB(bytes) {
    return (bytes / 1024 ** 3).toFixed(2);
}

// MAC-адрес маскируется: AA:BB:CC:**:**:**.
function maskMac(mac) {
    if (!mac) return 'нет';
    const parts = String(mac).split(':');
    if (parts.length < 6) return mac;
    return `${parts.slice(0, 3).join(':')}:**:**:**`;
}

// Локальное время в формате YYYY-MM-DD HH:mm:ss.
function formatDateTime(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

// Первый внешний IPv4-адрес.
function findPrimaryInterface(interfaces = require('os').networkInterfaces()) {
    for (const [name, addresses] of Object.entries(interfaces)) {
        for (const address of addresses || []) {
            if (address.family === 'IPv4' && !address.internal) {
                return { name, address: address.address };
            }
        }
    }
    return null;
}

// Информация об оперативной памяти.
function memoryInfo() {
    const os = require('os');
    const total = os.totalmem();
    const free = os.freemem();
    const used = total - free;
    return {
        total,
        free,
        used,
        usedPercent: (used / total) * 100,
        freePercent: (free / total) * 100
    };
}

module.exports = {
    GROUP,
    formatUptime,
    formatGB,
    maskMac,
    formatDateTime,
    findPrimaryInterface,
    memoryInfo
};
