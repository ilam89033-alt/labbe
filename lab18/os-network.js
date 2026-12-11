#!/usr/bin/env node
// Задание 3: сетевые интерфейсы и информация о пользователе.

const os = require('os');
const { GROUP, maskMac, findPrimaryInterface } = require('./utils');

function main() {
    // Сетевые интерфейсы.
    const interfaces = os.networkInterfaces();
    console.log('=== Сетевые интерфейсы ===');

    let addressesCount = 0;
    for (const [name, addresses] of Object.entries(interfaces)) {
        for (const address of addresses || []) {
            addressesCount += 1;
            console.log(`Интерфейс: ${name} (${address.family})`);
            console.log(`  IP:         ${address.address}`);
            console.log(`  MAC:        ${maskMac(address.mac)}`);
            console.log(`  Внутренний: ${address.internal ? 'да' : 'нет'}`);
        }
    }

    const primary = findPrimaryInterface(interfaces);
    console.log('');
    console.log(`Всего интерфейсов: ${Object.keys(interfaces).length} (адресов: ${addressesCount})`);
    console.log(`Основной интерфейс: ${primary ? `${primary.name} (${primary.address})` : 'не найден'}`);
    console.log('');

    // Информация о пользователе.
    const user = os.userInfo();
    console.log('=== Информация о пользователе ===');
    console.log(`Имя пользователя:    ${user.username}`);
    console.log(`UID:                 ${user.uid}`);
    console.log(`GID:                 ${user.gid}`);
    console.log(`Домашняя директория: ${user.homedir}`);
    console.log(`Оболочка:            ${user.shell || 'недоступна'}`);
    console.log('');

    // Безопасность: проверка root.
    console.log(`Группа: ${GROUP}`);
    const isRoot = user.uid === 0;
    console.log(`Проверка root: ${isRoot ? 'ДА - вы работаете от root!' : 'нет'}`);
}

main();
