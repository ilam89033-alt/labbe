// Общие данные для всех скриптов лабораторной №21.
const GROUP = '478';
const STUDENT = 'Матусевич Илья Михайлович';

// Отметка времени в формате [2026-12-12 10:00:00].
function timestamp(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

module.exports = { GROUP, STUDENT, timestamp };
