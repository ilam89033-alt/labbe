// Сборка проекта: читает config.json и создаёт файл в dist/.

const fs = require('fs');
const path = require('path');
const { CliError } = require('../utils/errors');

function loadConfig(configPath = './config.json') {
    const full = path.resolve(configPath);

    if (!fs.existsSync(full)) {
        throw new CliError(`файл конфигурации не найден: ${configPath}`, {
            details: 'Укажите путь через --config.\nПодробности: config.json отсутствует в корне проекта'
        });
    }

    try {
        return JSON.parse(fs.readFileSync(full, 'utf8'));
    } catch (err) {
        throw new CliError(`некорректный JSON в файле ${configPath}: ${err.message}`);
    }
}

function buildProject({ configPath = './config.json', dryRun = false } = {}) {
    const config = loadConfig(configPath);
    const name = config.name || 'my-app';
    const configDir = path.dirname(path.resolve(configPath));
    const outDir = path.resolve(configDir, config.outDir || 'dist');
    const outFile = path.join(outDir, `${name}.js`);

    if (dryRun) {
        return { name, outFile, written: false };
    }

    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(
        outFile,
        `// Сборка проекта ${name}\nmodule.exports = { name: ${JSON.stringify(name)}, builtAt: ${JSON.stringify(new Date().toISOString())} };\n`,
        'utf8'
    );

    return { name, outFile, written: true };
}

module.exports = { loadConfig, buildProject };
