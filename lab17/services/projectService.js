// Инициализация проекта: файлы, опции, git.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { CliError } = require('../utils/errors');

const PROJECT_TYPES = {
    web: 'Web-приложение',
    cli: 'CLI-утилита',
    lib: 'Библиотека',
    service: 'Микросервис'
};
const PROJECT_TYPE_KEYS = Object.keys(PROJECT_TYPES);

function validateProjectType(type) {
    if (!PROJECT_TYPE_KEYS.includes(type)) {
        throw new CliError(`неизвестный тип проекта "${type}".`, {
            details: `Допустимые значения: ${PROJECT_TYPE_KEYS.join(', ')}`
        });
    }
    return type;
}

function initProject({ name, type, typescript, eslint, prettier, jest: useJest, git, baseDir = process.cwd() }) {
    if (!name) throw new CliError('не указано название проекта (--name).');
    if (!type) throw new CliError('не указан тип проекта (--type).');
    validateProjectType(type);

    const directory = path.join(baseDir, name);
    if (fs.existsSync(directory)) {
        throw new CliError(`директория уже существует: ${directory}`, {
            details: 'Выберите другое имя проекта.'
        });
    }

    fs.mkdirSync(directory, { recursive: true });

    const pkg = { name, version: '1.0.0', private: true, type: 'commonjs' };
    if (typescript) pkg.devDependencies = { typescript: '^5.0.0' };
    fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');

    const files = ['package.json'];

    if (typescript) {
        fs.writeFileSync(
            path.join(directory, 'tsconfig.json'),
            JSON.stringify({ compilerOptions: { strict: true, target: 'ES2022', module: 'commonjs' } }, null, 2) + '\n'
        );
        files.push('tsconfig.json');
    }

    if (eslint) {
        fs.writeFileSync(
            path.join(directory, '.eslintrc.json'),
            JSON.stringify({ root: true, env: { node: true, es2022: true } }, null, 2) + '\n'
        );
        files.push('.eslintrc.json');
    }

    if (prettier) {
        fs.writeFileSync(path.join(directory, '.prettierrc'), JSON.stringify({ semi: true, singleQuote: true }, null, 2) + '\n');
        files.push('.prettierrc');
    }

    if (useJest) {
        fs.writeFileSync(path.join(directory, 'jest.config.js'), "module.exports = { testEnvironment: 'node' };\n");
        files.push('jest.config.js');
    }

    if (git) {
        try {
            execFileSync('git', ['init', '-q'], { cwd: directory });
            files.push('.git/');
        } catch (err) {
            // git может быть не установлен - проект всё равно создан
        }
    }

    fs.writeFileSync(path.join(directory, 'README.md'), `# ${name}\n\nТип: ${PROJECT_TYPES[type]}\n`);
    files.push('README.md');

    return {
        name,
        type,
        typeLabel: PROJECT_TYPES[type],
        options: [
            typescript && 'TypeScript',
            eslint && 'ESLint',
            prettier && 'Prettier',
            useJest && 'Jest'
        ].filter(Boolean),
        git: Boolean(git),
        directory,
        files
    };
}

module.exports = { PROJECT_TYPES, PROJECT_TYPE_KEYS, validateProjectType, initProject };
