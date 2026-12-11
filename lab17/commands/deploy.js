// Задание 5: команда deploy с подтверждением (или --force).

const fs = require('fs');
const path = require('path');
const inquirer = require('inquirer');
const { CliError } = require('../utils/errors');
const { out, success, warn } = require('../utils/output');

function register(program) {
    program
        .command('deploy')
        .description('развернуть проект')
        .option('-e, --env <env>', 'окружение', 'production')
        .option('-f, --force', 'без подтверждения')
        .action(async (options) => {
            if (!options.force) {
                if (!(process.stdin.isTTY && process.stdout.isTTY)) {
                    throw new CliError('требуется подтверждение. Используйте --force в неинтерактивном режиме.');
                }

                warn(`Вы собираетесь развернуть проект в ${options.env}!`);
                const answer = await inquirer.prompt([
                    { type: 'confirm', name: 'ok', message: 'Продолжить?', default: false }
                ]);
                if (!answer.ok) {
                    out('Развёртывание отменено.');
                    return;
                }
            }

            const distDir = path.resolve('dist');
            fs.mkdirSync(distDir, { recursive: true });

            const manifest = {
                env: options.env,
                deployedAt: new Date().toISOString(),
                url: `https://my-app.example.com/${options.env}`
            };
            const manifestFile = path.join(distDir, `deploy-${options.env}.json`);
            fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + '\n');

            success('Развёрнуто успешно');
            out(`URL: ${manifest.url}`);
            out(`Манифест: ${manifestFile}`);
        });
}

module.exports = { register };
