#!/usr/bin/env node
// Задание 5: EventBus с приоритетами, wildcard-событиями, once-кэшем,
// метриками и интеграцией с модулями os и http.

const EventEmitter = require('events');
const http = require('http');
const os = require('os');
const { GROUP, section, subsection, plural } = require('./utils');

const TAG = `[${GROUP}]`;

class EventBus extends EventEmitter {
    constructor() {
        super();
        this.registry = new Map(); // event -> [{ listener, priority, once }]
        this.anyListeners = [];
        this.metrics = new Map(); // event -> { count, errors, lastCall }
        this.totalEvents = 0;
    }

    // Подписка с приоритетом: чем выше, тем раньше вызовется.
    on(event, listener, priority = 0) {
        const entries = this.registry.get(event) || [];
        entries.push({ listener, priority, once: false });
        // Стабильная сортировка: при равном приоритете порядок добавления сохраняется.
        entries.sort((a, b) => b.priority - a.priority);
        this.registry.set(event, entries);
        return this;
    }

    // Одноразовая подписка.
    once(event, listener, priority = 0) {
        const entries = this.registry.get(event) || [];
        entries.push({ listener, priority, once: true });
        entries.sort((a, b) => b.priority - a.priority);
        this.registry.set(event, entries);
        return this;
    }

    // Wildcard: слушатель на все события.
    onAny(listener) {
        this.anyListeners.push(listener);
        return this;
    }

    off(event, listener) {
        const entries = this.registry.get(event);
        if (!entries) return this;
        this.registry.set(event, entries.filter((entry) => entry.listener !== listener));
        return this;
    }

    listenerCount(event) {
        return (this.registry.get(event) || []).length;
    }

    emit(event, ...args) {
        const entries = this.registry.get(event) || [];

        // У error специальный статус: без слушателя выбрасывается исключение.
        if (event === 'error' && entries.length === 0) {
            const err = args[0] instanceof Error ? args[0] : new Error(String(args[0] ?? 'Неизвестная ошибка'));
            throw err;
        }

        for (const anyListener of [...this.anyListeners]) {
            anyListener(event, args);
        }

        const metric = this.metrics.get(event) || { count: 0, errors: 0, lastCall: null };
        metric.count += 1;
        metric.lastCall = new Date().toISOString();
        this.metrics.set(event, metric);
        this.totalEvents += 1;

        for (const entry of [...entries]) {
            if (entry.once) this.off(event, entry.listener);
            try {
                entry.listener(...args);
            } catch (err) {
                metric.errors += 1;
                const name = entry.listener.name || 'anonymous';
                console.log(`[ERROR] ${TAG} Ошибка в слушателе "${name}": ${err.message}`);
            }
        }

        return entries.length > 0;
    }

    getMetrics() {
        const events = {};
        for (const [event, metric] of this.metrics) events[event] = metric.count;

        const listeners = {};
        for (const [event, entries] of this.registry) {
            if (entries.length) listeners[event] = entries.length;
        }

        return { group: GROUP, events, total: this.totalEvents, listeners };
    }

    getDetailedMetrics() {
        return [...this.metrics.entries()].map(([event, metric]) => ({
            event,
            count: metric.count,
            errors: metric.errors,
            lastCall: metric.lastCall
        }));
    }
}

function startServer(bus, port) {
    const server = http.createServer((req, res) => {
        bus.emit('request', { method: req.method, url: req.url });

        if (req.method === 'GET' && req.url === '/metrics') {
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(bus.getMetrics(), null, 4));
        } else {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('Not Found');
        }
    });

    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, () => resolve(server));
    });
}

function httpGet(url) {
    return new Promise((resolve, reject) => {
        http.get(url, (res) => {
            let body = '';
            res.setEncoding('utf8');
            res.on('data', (chunk) => { body += chunk; });
            res.on('end', () => resolve({ status: res.statusCode, body }));
        }).on('error', reject);
    });
}

async function main() {
    const portIndex = process.argv.indexOf('--port');
    const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) : 3000;

    const bus = new EventBus();

    section(`EventBus (группа ${GROUP})`);

    subsection('Приоритеты');
    bus.on('priority', () => console.log('[priority 0] Низкий приоритет'), 0);
    bus.on('priority', () => console.log('[priority 10] Высокий приоритет'), 10);
    bus.on('priority', () => console.log('[priority 5] Средний приоритет'), 5);
    bus.emit('priority');

    subsection('Wildcard');
    const wildcardShown = new Set(['greet', 'info']);
    bus.onAny((event, args) => {
        if (wildcardShown.has(event)) {
            console.log(`[onAny] Событие "${event}" с аргументами: ${JSON.stringify(args)}`);
        }
    });

    bus.on('greet', (name) => console.log(`[greet] Привет, ${name}!`));
    bus.on('info', (group) => console.log(`[info] ${group}`));
    bus.emit('greet', 'Иван');
    bus.emit('info', GROUP);

    subsection('Once-кэш');
    let tick = 0;
    let onceCalls = 0;
    bus.on('tick', () => {
        tick += 1;
        console.log(`[tick] Вызов ${tick}`);
    });
    bus.once('tick', () => {
        onceCalls += 1;
    });
    for (let i = 0; i < 3; i += 1) bus.emit('tick');
    console.log(`once-слушатель вызван: ${onceCalls} раз`);

    subsection('Обработка ошибок');

    // Слушатель error с высоким приоритетом.
    bus.on('error', (err) => console.log(`[ERROR] ${TAG} ${err.message}`), 10);
    bus.emit('error', new Error('Тестовая ошибка шины событий'));

    bus.on('test', function test() {
        throw new Error('сбой в слушателе test');
    });
    bus.on('test2', function test2() {
        throw new Error('сбой в слушателе test2');
    });
    bus.emit('test');
    bus.emit('test2');

    subsection('Метрики');
    for (const metric of bus.getDetailedMetrics()) {
        const errors = metric.errors
            ? ` (${metric.errors} ${plural(metric.errors, ['ошибка', 'ошибки', 'ошибок'])})`
            : '';
        console.log(`${metric.event}: ${metric.count} ${plural(metric.count, ['вызов', 'вызова', 'вызовов'])}${errors}`);
    }
    console.log(`Всего событий: ${bus.totalEvents}`);

    subsection('Интеграция с os');
    bus.on('system:stats', (stats) => {
        console.log(`[os] ядер: ${stats.cores}, свободно RAM: ${(stats.freeMem / 1024 ** 3).toFixed(2)} ГБ, loadavg(1m): ${stats.loadAvg.toFixed(2)}`);
    });
    for (let i = 0; i < 2; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        bus.emit('system:stats', {
            freeMem: os.freemem(),
            loadAvg: os.loadavg()[0],
            cores: os.cpus().length
        });
    }

    subsection('HTTP-интеграция');
    const server = await startServer(bus, port);
    const response = await httpGet(`http://localhost:${port}/metrics`);
    console.log(`$ curl http://localhost:${port}/metrics`);
    console.log(response.body);
    await new Promise((resolve) => server.close(resolve));

    console.log('');
    console.log(`Готово: ${bus.totalEvents} ${plural(bus.totalEvents, ['событие', 'события', 'событий'])} обработано.`);
}

main().catch((err) => {
    console.error(`Ошибка: ${err.message}`);
    process.exitCode = 1;
});
