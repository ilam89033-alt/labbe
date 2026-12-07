// Лабораторная работа № 14, задание 1.
// Создание файла student_13.txt, добавление количества записей и чтение файла.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const {
    VARIANT,
    STUDENT,
    GROUP,
    wrapError,
    formatDateTime,
    countNonEmptyLines
} = require('./lab14-utils');

// Имя файла и его полный путь относительно текущей рабочей директории
const FILE_NAME = `student_${VARIANT}.txt`;
const FILE_PATH = path.join(process.cwd(), FILE_NAME);

// Любимые книги студента (5 записей)
const FAVORITE_BOOKS = [
    '"Мастер и Маргарита" — М. Булгаков',
    '"Преступление и наказание" — Ф. Достоевский',
    '"1984" — Дж. Оруэлл',
    '"Гарри Поттер и философский камень" — Дж. Роулинг',
    '"Дюна" — Ф. Герберт'
];

// Формирует исходное содержимое файла
function buildInitialContent(now) {
    const lines = [
        `Студент: ${STUDENT}`,
        `Группа: ${GROUP}`,
        `Вариант: ${VARIANT}`,
        `Дата: ${formatDateTime(now)}`,
        '',
        'Любимые книги:',
        ...FAVORITE_BOOKS.map((book, index) => `${index + 1}. ${book}`)
    ];

    return lines.join('\n') + '\n';
}

// Записывает файл (перезаписывает, если он уже существует)
async function writeStudentFile(content) {
    try {
        await fsp.writeFile(FILE_PATH, content, { encoding: 'utf8', flag: 'w' });
    } catch (err) {
        throw wrapError(err, 'запись файла', FILE_NAME);
    }
}

// Добавляет строку в конец файла
async function appendToStudentFile(text) {
    try {
        await fsp.appendFile(FILE_PATH, text, 'utf8');
    } catch (err) {
        throw wrapError(err, 'добавление в файл', FILE_NAME);
    }
}

// Читает файл целиком
async function readStudentFile() {
    try {
        return await fsp.readFile(FILE_PATH, 'utf8');
    } catch (err) {
        throw wrapError(err, 'чтение файла', FILE_NAME);
    }
}

// Выводит содержимое файла в отформатированном виде
function printFormatted(text) {
    console.log('Содержимое файла:');
    console.log('─────────────────────────────────');
    console.log(text.trimEnd());
    console.log('─────────────────────────────────');
}

async function main() {
    const now = new Date();

    // 1. Создаём файл и записываем основную информацию
    await writeStudentFile(buildInitialContent(now));
    console.log(`Создан файл: ${FILE_NAME}`);

    // 2. Читаем файл, чтобы посчитать уже записанные строки
    const beforeAppend = await readStudentFile();
    const records = countNonEmptyLines(beforeAppend);

    // 3. Добавляем в конец количество записей (пустая строка — для читаемости)
    await appendToStudentFile(`\nКоличество записей: ${records}\n`);

    // 4. Повторно читаем уже итоговый файл и выводим его на экран
    const finalContent = await readStudentFile();
    printFormatted(finalContent);
}

main().catch((err) => {
    console.error('❌ Ошибка задания 1:', err.message);
    if (err.operation) console.error(`   Операция: ${err.operation}`);
    if (err.code) console.error(`   Код: ${err.code}`);
    process.exitCode = 1;
});
