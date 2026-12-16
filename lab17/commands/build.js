// Задание 5: команда build.

const { buildProject } = require('../services/buildService');
const { out, success } = require('../utils/output');

function register(program) {
    program
        .command('build')
        .description('собрать проект')
        .option('-c, --config <path>', 'путь к конфигурации', 'config.json')
        .option('--dry-run', 'показать, что будет собрано, без изменений')
        .action((options) => {
            const started = Date.now();
            const result = buildProject({ configPath: options.config, dryRun: options.dryRun });
            const seconds = ((Date.now() - started) / 1000).toFixed(1);

            if (options.dryRun) {
                out(`[DRY-RUN] Будет собран проект "${result.name}" → ${result.outFile}`);
                return;
            }

            success(`Сборка завершена за ${seconds}s`);
            out(`Результат: ${result.outFile}`);
        });
}

module.exports = { register };
