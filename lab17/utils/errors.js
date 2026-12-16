// Единый класс ошибки CLI и обработчик фатальных ошибок.

class CliError extends Error {
    constructor(message, { details, exitCode = 1 } = {}) {
        super(message);
        this.name = 'CliError';
        this.details = details;
        this.exitCode = exitCode;
    }
}

const isProduction = () => process.env.NODE_ENV === 'production';

// Выводит понятное сообщение вместо стектрейса.
// В development дополнительно печатает стек, в production - только краткое сообщение.
function handleFatal(err) {
    const { error } = require('./output');

    if (err instanceof CliError) {
        error(err.message);
        if (err.details) {
            const lines = String(err.details).split('\n').map((line) => `  ${line}`).join('\n');
            process.stderr.write(lines + '\n');
        }
    } else {
        error(`непредвиденная ошибка: ${err.message}`);
        if (!isProduction() && err.stack) {
            process.stderr.write(err.stack + '\n');
        }
    }

    process.exitCode = err.exitCode || 1;
}

module.exports = { CliError, isProduction, handleFatal };
