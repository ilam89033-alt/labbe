#!/usr/bin/env node
// Задание 1: базовая информация о платформе и архитектуре.

const os = require('os');
const { GROUP, formatUptime } = require('./utils');

// Условный вывод в зависимости от платформы.
function platformMessage(platform = os.platform()) {
    switch (platform) {
        case 'win32':
            return 'Вы работаете в Windows';
        case 'linux':
            return 'Вы работаете в Linux';
        case 'darwin':
            return 'Вы работаете в macOS';
        default:
            return 'Неизвестная платформа';
    }
}

function main() {
    const platform = os.platform();

    console.log(`=== Информация о системе (группа ${GROUP}) ===`);
    console.log('');
    console.log(`Платформа:     ${platform}`);
    console.log(`Тип ОС:        ${os.type()}`);
    console.log(`Архитектура:   ${os.arch()}`);
    console.log(`Версия ОС:     ${os.release()}`);
    console.log(`Имя хоста:     ${os.hostname()}`);
    console.log(`Время работы:  ${formatUptime(os.uptime())}`);
    console.log('');
    console.log(platformMessage(platform));
}

if (require.main === module) main();

module.exports = { platformMessage };
