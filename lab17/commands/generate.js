// Задание 2: команда generate с опциями и флагами.

const { generateReport, validateType } = require('../services/reportService');
const { out, info } = require('../utils/output');

function register(program) {
    program
        .command('generate')
        .description('сгенерировать отчёт')
        .option('-t, --type <type>', 'тип отчёта (html, pdf, json, csv)', 'html')
        .option('-o, --output <path>', 'путь для сохранения')
        .option('-f, --force', 'перезаписать существующий файл')
        .option('--dry-run', 'показать, что будет сделано, без выполнения')
        .action((options) => {
            validateType(options.type);

            if (program.opts().verbose) info('[VERBOSE] Запуск генерации отчёта...');
            if (program.opts().verbose) info(`[VERBOSE] Тип отчёта: ${options.type}`);

            if (options.dryRun) {
                out(`[DRY-RUN] Будет сгенерирован отчёт типа: ${options.type}`);
                out(`[DRY-RUN] Файл будет сохранён в: ${options.output || `./output.${options.type}`}`);
                out('[DRY-RUN] Действия не выполнены (режим проверки)');
                return;
            }

            const report = generateReport({ type: options.type, output: options.output, force: options.force });
            if (program.opts().verbose) info(`[VERBOSE] Путь сохранения: ${report.file}`);
            out(`Отчёт успешно сгенерирован: ${report.file}`);
        });
}

module.exports = { register };
