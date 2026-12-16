// Юнит-тесты сервисов: изолированы от ввода-вывода.

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { validateType, buildReportContent, generateReport } = require('../../services/reportService');
const { processFiles } = require('../../services/processService');
const { initProject } = require('../../services/projectService');
const { buildProject } = require('../../services/buildService');

function tempDir() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'lab17-'));
}

describe('reportService', () => {
    it('принимает допустимые типы отчёта', () => {
        for (const type of ['html', 'pdf', 'json', 'csv']) {
            assert.strictEqual(validateType(type), type);
        }
    });

    it('отклоняет неизвестный тип отчёта', () => {
        assert.throws(() => validateType('unknown'), /недопустимый тип/);
    });

    it('генерирует корректный JSON-отчёт', () => {
        const data = JSON.parse(buildReportContent('json'));
        assert.strictEqual(data.lab, 17);
        assert.strictEqual(data.group, 'ББМО-01-23');
    });

    it('не перезаписывает существующий файл без --force', () => {
        const output = path.join(tempDir(), 'report.json');
        fs.writeFileSync(output, 'old');
        assert.throws(() => generateReport({ type: 'json', output }), /уже существует/);
        const report = generateReport({ type: 'json', output, force: true });
        assert.ok(report.written);
    });

    it('в режиме dry-run не создаёт файл', () => {
        const output = path.join(tempDir(), 'dry.json');
        generateReport({ type: 'json', output, dryRun: true });
        assert.strictEqual(fs.existsSync(output), false);
    });
});

describe('processService', () => {
    it('считает существующие и отсутствующие файлы', () => {
        const dir = tempDir();
        const existing = path.join(dir, 'a.txt');
        fs.writeFileSync(existing, '12345');

        const result = processFiles([existing, path.join(dir, 'missing.txt')]);
        assert.strictEqual(result.processed, 1);
        assert.strictEqual(result.skipped, 1);
        assert.strictEqual(result.results[0].size, 5);
    });

    it('требует хотя бы один файл', () => {
        assert.throws(() => processFiles([]), /не указаны файлы/);
    });
});

describe('projectService', () => {
    it('создаёт проект с опциями', () => {
        const baseDir = tempDir();
        const project = initProject({ name: 'demo', type: 'cli', typescript: true, prettier: true, baseDir });
        assert.ok(fs.existsSync(path.join(baseDir, 'demo', 'package.json')));
        assert.deepStrictEqual(project.options, ['TypeScript', 'Prettier']);
    });

    it('отклоняет неизвестный тип проекта', () => {
        assert.throws(() => initProject({ name: 'x', type: 'unknown', baseDir: tempDir() }), /неизвестный тип проекта/);
    });
});

describe('buildService', () => {
    it('завершается ошибкой без config.json', () => {
        assert.throws(
            () => buildProject({ configPath: path.join(tempDir(), 'config.json') }),
            /файл конфигурации не найден/
        );
    });

    it('собирает проект при наличии конфигурации', () => {
        const dir = tempDir();
        fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ name: 'my-app' }));
        const result = buildProject({ configPath: path.join(dir, 'config.json') });
        assert.ok(fs.existsSync(result.outFile));
    });
});
