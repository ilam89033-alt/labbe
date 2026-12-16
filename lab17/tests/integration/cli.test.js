// Интеграционные тесты: запускают настоящий CLI через child_process.

const assert = require('assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BIN = path.join(__dirname, '..', '..', 'bin', 'my-cli.js');

function run(args, options = {}) {
    return spawnSync(process.execPath, [BIN, ...args], { encoding: 'utf8', ...options });
}

function tempDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'lab17-cli-'));
}

describe('CLI (интеграция)', () => {
    it('--help выводит справку и код 0', () => {
        const result = run(['--help']);
        assert.strictEqual(result.status, 0);
        assert.match(result.stdout, /Usage: my-cli/);
    });

    it('--version выводит версию', () => {
        const result = run(['--version']);
        assert.strictEqual(result.status, 0);
        assert.match(result.stdout.trim(), /^\d+\.\d+\.\d+$/);
    });

    it('неизвестная команда возвращает код 1', () => {
        const result = run(['unknown']);
        assert.strictEqual(result.status, 1);
        assert.match(result.stderr, /неизвестная команда/);
    });

    it('greet выводит приветствие', () => {
        const result = run(['greet', 'Иван']);
        assert.strictEqual(result.status, 0);
        assert.match(result.stdout, /Привет, Иван!/);
        assert.match(result.stdout, /ББМО-01-23/);
    });

    it('info выводит данные о группе', () => {
        const result = run(['info']);
        assert.match(result.stdout, /Группа: ББМО-01-23/);
        assert.match(result.stdout, /Лабораторная работа: №17/);
    });

    it('generate --dry-run не создаёт файл', () => {
        const cwd = tempDir();
        const result = run(['generate', '--type', 'json', '--dry-run'], { cwd });
        assert.strictEqual(result.status, 0);
        assert.match(result.stdout, /DRY-RUN/);
        assert.strictEqual(fs.readdirSync(cwd).length, 0);
    });

    it('generate отклоняет неизвестный тип с кодом 1', () => {
        const result = run(['generate', '--type', 'unknown']);
        assert.strictEqual(result.status, 1);
        assert.match(result.stderr, /недопустимый тип/);
    });

    it('build --dry-run не изменяет файлы', () => {
        const cwd = tempDir();
        fs.writeFileSync(path.join(cwd, 'config.json'), JSON.stringify({ name: 'demo' }));
        const result = run(['build', '--dry-run'], { cwd });
        assert.strictEqual(result.status, 0);
        assert.strictEqual(fs.existsSync(path.join(cwd, 'dist')), false);
    });
});
