// Задание 1: базовые команды greet и info.

const { out } = require('../utils/output');

const GROUP = 'ББМО-01-23';
const STUDENT = 'Матусевич Илья Михайлович';

function register(program) {
    program
        .command('greet <name>')
        .description('поприветствовать пользователя')
        .action((name) => {
            out(`Привет, ${name}! Добро пожаловать в CLI-приложение группы ${GROUP}.`);
        });

    program
        .command('info')
        .description('вывести информацию о группе')
        .action(() => {
            out(`Группа: ${GROUP}`);
            out(`Студент: ${STUDENT}`);
            out('Лабораторная работа: №17');
            out('');
            out(`Дата: ${new Date().toISOString().slice(0, 10)}`);
        });
}

module.exports = { register };
