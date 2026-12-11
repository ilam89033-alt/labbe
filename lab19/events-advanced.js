#!/usr/bin/env node
// Задание 4: newListener, removeListener, система плагинов,
// демонстрация утечки памяти и асинхронные слушатели.

const EventEmitter = require('events');
const { GROUP, section, subsection } = require('./utils');

const TAG = `[${GROUP}]`;

class PluginManager extends EventEmitter {
    constructor() {
        super();
        this.plugins = new Map();
    }

    register(name, plugin) {
        this.plugins.set(name, plugin);
        this.emit('plugin:registered', name);
        if (plugin.event) this.on(plugin.event, plugin.handler);
        return this;
    }

    unregister(name) {
        const plugin = this.plugins.get(name);
        if (!plugin) return false;
        if (plugin.event) this.removeListener(plugin.event, plugin.handler);
        this.plugins.delete(name);
        this.emit('plugin:removed', name);
        return true;
    }
}

section('Система плагинов');

const manager = new PluginManager();

// newListener срабатывает при добавлении любого слушателя.
manager.on('newListener', (event) => {
    if (event === 'newListener' || event === 'removeListener') return;
    console.log(`[newListener] Добавлен слушатель "${event}"`);
});

// removeListener срабатывает при удалении слушателя.
manager.on('removeListener', (event) => {
    if (event === 'newListener' || event === 'removeListener') return;
    console.log(`[removeListener] Удалён слушатель "${event}"`);
});

manager.on('plugin:registered', (name) => console.log(`[PLUGIN] Зарегистрирован: ${name}`));
manager.on('plugin:removed', (name) => console.log(`[PLUGIN] Удалён: ${name}`));

const loggerPlugin = {
    event: 'log',
    handler: () => console.log('LoggerPlugin: запись в лог')
};
const alertPlugin = {
    event: 'alert',
    handler: () => console.log('AlertPlugin: оповещение')
};

manager.register('LoggerPlugin', loggerPlugin);
manager.register('AlertPlugin', alertPlugin);
manager.emit('log');
manager.emit('alert');
manager.unregister('LoggerPlugin');

subsection('Демонстрация утечки');

const leaky = new EventEmitter();
leaky.setMaxListeners(2000);
const leakHandler = () => {};

for (let i = 0; i < 10; i += 1) leaky.on('leak', leakHandler);
console.log(`Слушателей до: ${leaky.listenerCount('leak')}`);

for (let i = 0; i < 1000; i += 1) leaky.on('leak', leakHandler);
console.log(`Слушателей после добавления 1000: ${leaky.listenerCount('leak')}`);

leaky.removeAllListeners('leak');
console.log(`Слушателей после removeAllListeners: ${leaky.listenerCount('leak')}`);

subsection('Асинхронные слушатели');

const asyncEmitter = new EventEmitter();

asyncEmitter.on('async', async () => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    console.log(`${TAG} async-слушатель завершён через 100ms`);
});

console.log(`${TAG} emit вызван (не ждёт async-слушатель)`);
asyncEmitter.emit('async');

// setImmediate выполняется раньше, чем завершится async-слушатель.
setImmediate(() => {
    console.log(`${TAG} setImmediate выполнился раньше async-слушателя`);
});
