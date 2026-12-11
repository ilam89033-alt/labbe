// Задание 3: интерактивный режим (inquirer) и неинтерактивный режим через флаги.

const inquirer = require('inquirer');
const { initProject, PROJECT_TYPES } = require('../services/projectService');
const { CliError } = require('../utils/errors');
const { out, success } = require('../utils/output');

function canPrompt() {
    return Boolean(process.stdin.isTTY && process.stdout.isTTY);
}

async function readStdin() {
    if (process.stdin.isTTY) return '';
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    return Buffer.concat(chunks).toString('utf8').trim();
}

function register(program) {
    program
        .command('init')
        .description('инициализировать проект')
        .option('-n, --name <name>', 'название проекта')
        .option('-t, --type <type>', 'тип проекта (web, cli, lib, service)')
        .option('--typescript', 'добавить TypeScript')
        .option('--eslint', 'добавить ESLint')
        .option('--prettier', 'добавить Prettier')
        .option('--jest', 'добавить Jest')
        .option('--git', 'инициализировать Git-репозиторий')
        .option('--token <token>', 'токен доступа')
        .option('--no-interactive', 'отключить интерактивный режим')
        .action(async (options) => {
            let answers = { ...options };

            const needDialog = options.interactive !== false && canPrompt() && (!options.name || !options.type);

            if (needDialog) {
                const questions = [];

                if (!options.name) {
                    questions.push({ type: 'input', name: 'name', message: 'Введите название проекта:', default: 'my-project' });
                }
                if (!options.type) {
                    questions.push({
                        type: 'list',
                        name: 'type',
                        message: 'Выберите тип проекта:',
                        choices: Object.entries(PROJECT_TYPES).map(([value, label]) => ({ name: label, value }))
                    });
                }
                if (!options.typescript && !options.eslint && !options.prettier && !options.jest) {
                    questions.push({
                        type: 'checkbox',
                        name: 'extras',
                        message: 'Выберите дополнительные опции:',
                        choices: ['TypeScript', 'ESLint', 'Prettier', 'Jest']
                    });
                }
                if (!options.git) {
                    questions.push({ type: 'confirm', name: 'git', message: 'Использовать Git?', default: true });
                }
                if (!options.token) {
                    questions.push({ type: 'password', name: 'token', message: 'Введите токен доступа:', mask: '*' });
                }

                const answered = await inquirer.prompt(questions);
                answers = { ...answers, ...answered };

                if (answered.extras) {
                    answers.typescript = answered.extras.includes('TypeScript');
                    answers.eslint = answered.extras.includes('ESLint');
                    answers.prettier = answered.extras.includes('Prettier');
                    answers.jest = answered.extras.includes('Jest');
                }
            } else {
                // Данные из stdin (конвейер) используются как --name.
                if (!answers.name) {
                    const input = await readStdin();
                    if (input) answers.name = input.split(/\r?\n/)[0];
                }

                const missing = [];
                if (!answers.name) missing.push('--name');
                if (!answers.type) missing.push('--type');

                if (missing.length === 1) {
                    throw new CliError(`недостаточно данных. Укажите ${missing[0]}`);
                }
                if (missing.length > 1) {
                    throw new CliError(`в неинтерактивном режиме необходимо указать ${missing.join(' и ')}`);
                }
            }

            const project = initProject({
                name: answers.name,
                type: answers.type,
                typescript: Boolean(answers.typescript),
                eslint: Boolean(answers.eslint),
                prettier: Boolean(answers.prettier),
                jest: Boolean(answers.jest),
                git: Boolean(answers.git)
            });

            success(`Проект "${project.name}" успешно инициализирован!`);
            out(`Тип: ${project.typeLabel}`);
            out(`Опции: ${project.options.length ? project.options.join(', ') : 'нет'}`);
            out(`Git: ${project.git ? 'да' : 'нет'}`);
            out(`Директория: ${project.directory}`);
        });
}

module.exports = { register };
