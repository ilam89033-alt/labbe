#!/usr/bin/env node
// Задание 1: простой EventEmitter и подписка на события.

const EventEmitter = require('events');
const { GROUP, section } = require('./utils');

const emitter = new EventEmitter();

emitter.on('greet', (name) => console.log(`[greet] Привет, ${name}!`));
emitter.on('info', () => console.log(`[info] Группа: ${GROUP}`));
emitter.on('bye', () => console.log('[bye] До свидания!'));

section('Демонстрация EventEmitter');

// emit() возвращает true, если у события были слушатели.
const greetResult = emitter.emit('greet', 'Иван');
emitter.emit('info');
emitter.emit('bye');

console.log('');
console.log(`Событие "unknown" без слушателей: ${emitter.emit('unknown')}`);
console.log(`Событие "greet" со слушателями: ${greetResult}`);
