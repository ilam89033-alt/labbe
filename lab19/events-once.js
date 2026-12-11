#!/usr/bin/env node
// Задание 2: on, once, addListener и управление подписками.

const EventEmitter = require('events');
const { GROUP, section, subsection } = require('./utils');

const emitter = new EventEmitter();

section('Сравнение on и once');

let onCalls = 0;
let onceCalls = 0;

const onListener = (tick) => {
    onCalls += 1;
    console.log(`[tick #${tick}] on-слушатель`);
};

const onceListener = (tick) => {
    onceCalls += 1;
    console.log(`[tick #${tick}] once-слушатель`);
};

emitter.on('tick', onListener);
emitter.once('tick', onceListener);

for (let tick = 1; tick <= 3; tick += 1) {
    emitter.emit('tick', tick);
}

console.log('');
console.log(`on-слушатель вызван: ${onCalls} раза`);
console.log(`once-слушатель вызван: ${onceCalls} раз`);

subsection('Управление подписками');

function firstListener() {}
function secondListener() {}
function thirdListener() {}

emitter.on('demo', firstListener);
emitter.on('demo', secondListener);
// addListener - синоним on.
emitter.addListener('demo', thirdListener);

console.log(`Слушателей до удаления: ${emitter.listenerCount('demo')}`);
console.log(`listeners('demo'): [${emitter.listeners('demo').map((fn) => fn.name).join(', ')}]`);

emitter.removeListener('demo', secondListener);
console.log(`Слушателей после удаления одного: ${emitter.listenerCount('demo')}`);

emitter.removeAllListeners('demo');
console.log(`Слушателей после removeAllListeners: ${emitter.listenerCount('demo')}`);

subsection('Порядок вызова');

emitter.on('order', () => console.log(`1. Первый слушатель (группа ${GROUP})`));
emitter.on('order', () => console.log('2. Второй слушатель'));
emitter.on('order', () => console.log('3. Третий слушатель'));

emitter.emit('order');
