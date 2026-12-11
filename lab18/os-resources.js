#!/usr/bin/env node
// Задание 2: информация о процессоре, памяти и средней загрузке.

const os = require('os');
const { GROUP, formatGB, memoryInfo } = require('./utils');

function main() {
    // Процессор: количество логических ядер, модель, частоты.
    const cpus = os.cpus();
    const model = cpus.length ? cpus[0].model.trim() : 'неизвестно';
    const speeds = cpus.map((cpu) => cpu.speed);
    const averageSpeed = speeds.length
        ? Math.round(speeds.reduce((sum, speed) => sum + speed, 0) / speeds.length)
        : 0;

    console.log('=== Информация о процессоре ===');
    console.log(`Количество логических ядер: ${cpus.length}`);
    console.log(`Модель процессора:          ${model}`);
    console.log(`Средняя частота:            ${averageSpeed} МГц`);
    console.log('');

    // Память.
    const memory = memoryInfo();
    console.log('=== Информация о памяти ===');
    console.log(`Общий объём:   ${formatGB(memory.total)} ГБ`);
    console.log(`Свободно:      ${formatGB(memory.free)} ГБ`);
    console.log(`Использовано:  ${formatGB(memory.used)} ГБ (${memory.usedPercent.toFixed(1)}%)`);
    console.log('');

    // Средняя загрузка системы.
    console.log('=== Средняя загрузка ===');
    const load = os.loadavg();
    console.log(`[${load.map((value) => value.toFixed(2)).join(', ')}]`);
    if (os.platform() === 'win32') {
        console.log('Для Windows показатели загрузки недоступны (всегда 0).');
    } else {
        console.log(`За 1 мин: ${load[0].toFixed(2)} | за 5 мин: ${load[1].toFixed(2)} | за 15 мин: ${load[2].toFixed(2)}`);
    }
    console.log('');

    // Адаптивный вывод.
    console.log(`Группа: ${GROUP}`);
    if (memory.freePercent < 20) {
        console.log(`⚠ Внимание: свободной памяти меньше 20% (${memory.freePercent.toFixed(1)}%)`);
    } else {
        console.log('Память в норме');
    }
}

main();
