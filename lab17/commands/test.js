// Задание 5: команда test - запуск набора тестов через mocha.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { out, error, success } = require('../utils/output');

function packageRoot(id) {
    let dir = path.dirname(require.resolve(id));
    while (!fs.existsSync(path.join(dir, 'package.json'))) dir = path.dirname(dir);
    return dir;
}

function register(program) {
    program
        .command('test')
        .description('запустить тесты')
        .action(() => {
            const root = packageRoot('mocha');
            const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
            const mochaBin = path.join(root, pkg.bin.mocha.replace(/^\.\//, ''));

            const testsDir = path.join(__dirname, '..', 'tests');
            const args = [
                mochaBin,
                '--reporter', 'json',
                path.join(testsDir, 'unit'),
                path.join(testsDir, 'integration')
            ];

            const result = spawnSync(process.execPath, args, {
                encoding: 'utf8',
                cwd: path.join(__dirname, '..', '..'),
                env: { ...process.env, NODE_ENV: 'test' }
            });

            let report;
            try {
                report = JSON.parse(result.stdout);
            } catch (err) {
                error('не удалось разобрать результат тестирования');
                if (result.stdout) process.stderr.write(result.stdout + '\n');
                if (result.stderr) process.stderr.write(result.stderr + '\n');
                process.exitCode = 1;
                return;
            }

            const { passes, failures, tests } = report.stats;
            out(`Пройдено: ${passes}/${tests} тестов`);
            out(`Провалено: ${failures}`);
            out(`Время выполнения: ${report.stats.duration} ms`);

            if (failures > 0) {
                for (const failure of report.failures) {
                    process.stderr.write(`✖ ${failure.fullTitle}: ${failure.err.message}\n`);
                }
                process.exitCode = 1;
            } else {
                success('Все тесты пройдены');
            }
        });
}

module.exports = { register };
