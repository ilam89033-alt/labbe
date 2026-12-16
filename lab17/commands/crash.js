// Тестовая команда для демонстрации обработчика неотловленных ошибок.
// Скрыта из справки и не влияет на остальные команды.

function register(program) {
    program
        .command('crash', { hidden: true })
        .description('выбросить неотловленную ошибку (тест обработчика)')
        .action(() => {
            setImmediate(() => {
                throw new Error('Тестовая неотловленная ошибка');
            });
        });
}

module.exports = { register };
