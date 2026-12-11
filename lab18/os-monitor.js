#!/usr/bin/env node
// Задание 4: мониторинг системы в реальном времени.
// Слепок системы + расчёт загрузки CPU по разнице os.cpus().times,
// периодическая перерисовка и запись аномалий в monitor.log.

const os = require('os');
const fs = require('fs');
const path = require('path');
const {
    GROUP,
    formatGB,
    formatUptime,
    formatDateTime,
    findPrimaryInterface,
    memoryInfo
} = require('./utils');

const LOG_FILE = path.resolve('monitor.log');

const DEFAULTS = {
    interval: 2000,
    iterations: 0,
    once: false,
    explain: false,
    cpuWarn: 50,
    cpuCrit: 80,
    ramMin: 10
};

const USAGE = `Использование: node os-monitor.js [опции]

  --once             один слепок системы и один замер CPU
  --iterations <n>   сколько раз обновить показатели (0 - бесконечно)
  --interval <ms>    интервал обновления (по умолчанию 2000)
  --cpu-warn <n>     порог предупреждения CPU в % (по умолчанию 50)
  --cpu-crit <n>     критический порог CPU в % (по умолчанию 80)
  --ram-min <n>      минимум свободной памяти в % (по умолчанию 10)
  --explain          показывать расчёт загрузки CPU
  --help             эта справка`;

function parseArgs(argv) {
    const options = { ...DEFAULTS };

    for (let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const next = () => {
            const value = argv[i + 1];
            if (value === undefined) throw new Error(`для ${arg} нужно значение`);
            i += 1;
            return value;
        };

        switch (arg) {
            case '--once': options.once = true; break;
            case '--explain': options.explain = true; break;
            case '--interval': options.interval = Number(next()); break;
            case '--iterations': options.iterations = Number(next()); break;
            case '--cpu-warn': options.cpuWarn = Number(next()); break;
            case '--cpu-crit': options.cpuCrit = Number(next()); break;
            case '--ram-min': options.ramMin = Number(next()); break;
            case '--help': console.log(USAGE); process.exit(0); break;
            default: throw new Error(`неизвестный аргумент: ${arg}`);
        }
    }

    return options;
}

// Первичный сбор данных из предыдущих заданий в один объект.
function collectSnapshot() {
    const cpus = os.cpus();
    const memory = memoryInfo();
    const interfaces = os.networkInterfaces();
    const primary = findPrimaryInterface(interfaces);
    const user = os.userInfo();

    return {
        timestamp: new Date().toISOString(),
        group: GROUP,
        platform: os.platform(),
        osType: os.type(),
        osRelease: os.release(),
        hostname: os.hostname(),
        uptimeSeconds: Math.round(os.uptime()),
        cpu: {
            cores: cpus.length,
            model: cpus.length ? cpus[0].model.trim() : 'неизвестно'
        },
        memory: {
            totalGB: formatGB(memory.total),
            freeGB: formatGB(memory.free),
            usedPercent: memory.usedPercent
        },
        network: {
            interfaces: Object.keys(interfaces).length,
            primary: primary ? `${primary.name} (${primary.address})` : 'не найден'
        },
        user: {
            username: user.username,
            uid: user.uid,
            homedir: user.homedir
        }
    };
}

function printSnapshot(snapshot) {
    console.log('=== Первичный слепок системы ===');
    console.log(`Время:        ${snapshot.timestamp}`);
    console.log(`Группа:       ${snapshot.group}`);
    console.log(`Платформа:    ${snapshot.platform} (${snapshot.osType} ${snapshot.osRelease})`);
    console.log(`Хост:         ${snapshot.hostname}`);
    console.log(`Время работы: ${formatUptime(snapshot.uptimeSeconds)}`);
    console.log(`CPU:          ${snapshot.cpu.model} (ядер: ${snapshot.cpu.cores})`);
    console.log(`Память:       ${snapshot.memory.freeGB} ГБ свободно из ${snapshot.memory.totalGB} ГБ (${snapshot.memory.usedPercent.toFixed(1)}%)`);
    console.log(`Сеть:         ${snapshot.network.interfaces} интерфейсов, основной: ${snapshot.network.primary}`);
    console.log(`Пользователь: ${snapshot.user.username} (uid=${snapshot.user.uid}), дом: ${snapshot.user.homedir}`);
    console.log('');
}

// Снимок счётчиков времени CPU.
function cpuTimes() {
    return os.cpus().map((cpu) => cpu.times);
}

// Расчёт загрузки CPU за интервал: busy_diff / total_diff * 100.
function diffCpuTimes(before, after) {
    let idleDiff = 0;
    let totalDiff = 0;

    for (let i = 0; i < after.length; i += 1) {
        const prev = before[i];
        const curr = after[i];
        const prevTotal = prev.user + prev.nice + prev.sys + prev.idle + prev.irq;
        const currTotal = curr.user + curr.nice + curr.sys + curr.idle + curr.irq;
        totalDiff += currTotal - prevTotal;
        idleDiff += curr.idle - prev.idle;
    }

    const busyDiff = totalDiff - idleDiff;
    return {
        totalDiff,
        idleDiff,
        busyDiff,
        load: totalDiff > 0 ? (busyDiff / totalDiff) * 100 : 0
    };
}

async function sampleCpuLoad(delayMs = 1000) {
    const before = cpuTimes();
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    const after = cpuTimes();
    return diffCpuTimes(before, after);
}

// Аномалии пишутся в monitor.log.
function logWarning(message) {
    const line = `[${formatDateTime(new Date())}] [${GROUP}] Предупреждение: ${message}`;
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
}

function printSample(sample, options) {
    if (!options.explain) return;
    console.log('  Расчёт загрузки CPU:');
    console.log(`    totalDiff = ${sample.totalDiff}`);
    console.log(`    idleDiff  = ${sample.idleDiff}`);
    console.log(`    busyDiff  = totalDiff - idleDiff = ${sample.busyDiff}`);
    console.log(`    загрузка  = busyDiff / totalDiff * 100 = ${sample.load.toFixed(1)}%`);
}

async function main() {
    const options = parseArgs(process.argv.slice(2));

    printSnapshot(collectSnapshot());

    if (options.once) {
        const sample = await sampleCpuLoad(500);
        console.log(`CPU: ${sample.load.toFixed(1)}%`);
        printSample(sample, options);
        return;
    }

    console.log(`Мониторинг (группа ${GROUP}). Ctrl+C для выхода.`);
    console.log('');

    let warnings = 0;
    let iteration = 0;
    let stopped = false;

    process.on('SIGINT', () => {
        stopped = true;
    });

    while (!stopped && (options.iterations === 0 || iteration < options.iterations)) {
        const sample = await sampleCpuLoad(1000);
        const memory = memoryInfo();

        let marker = '';

        if (sample.load > options.cpuCrit) {
            marker = ' ▲▲';
            warnings += 1;
            logWarning(`критическая загрузка CPU: ${sample.load.toFixed(1)}%`);
        } else if (sample.load > options.cpuWarn) {
            marker = ' ▲';
            warnings += 1;
            logWarning(`высокая загрузка CPU: ${sample.load.toFixed(1)}%`);
        }

        if (memory.freePercent < options.ramMin) {
            marker += ' ⚠RAM';
            warnings += 1;
            logWarning(`мало свободной памяти: ${memory.freePercent.toFixed(1)}%`);
        }

        const line = `CPU: ${sample.load.toFixed(1)}% | RAM: ${memory.usedPercent.toFixed(1)}% (${formatGB(memory.free)} ГБ свободно)${marker}`;
        if (process.stdout.isTTY) process.stdout.write(`\r${line}   `);
        else process.stdout.write(line + '\n');

        printSample(sample, options);

        iteration += 1;
        if (!stopped && (options.iterations === 0 || iteration < options.iterations)) {
            await new Promise((resolve) => setTimeout(resolve, options.interval));
        }
    }

    if (process.stdout.isTTY) process.stdout.write('\n');
    console.log(`Мониторинг остановлен. Предупреждений: ${warnings}`);
}

if (require.main === module) {
    main().catch((err) => {
        console.error(`Ошибка: ${err.message}`);
        process.exitCode = 1;
    });
}

module.exports = { diffCpuTimes, collectSnapshot, parseArgs };
