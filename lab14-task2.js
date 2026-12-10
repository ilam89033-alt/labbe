// Лабораторная работа № 14, задание 2.
// Создание структуры каталогов project_13, файлов info.txt,
// перемещение/переименование/удаление папок и вывод дерева.

const fs = require('fs');
const fsp = fs.promises;
const path = require('path');

const {
    VARIANT,
    wrapError,
    pathExists,
    ensureDir,
    displayPath
} = require('./lab14-utils');

const PROJECT_NAME = `project_${VARIANT}`;
const PROJECT_ROOT = path.join(process.cwd(), PROJECT_NAME);

// Описание назначения для каждой создаваемой папки
const DIRECTORY_DESCRIPTIONS = {
    '': 'Корневая папка учебного проекта лабораторной работы № 14.',
    'src': 'Исходный код приложения.',
    'src/modules': 'Подключаемые модули и бизнес-логика приложения.',
    'src/components': 'Повторно используемые компоненты интерфейса.',
    'src/utils': 'Вспомогательные функции и утилиты.',
    'data': 'Данные приложения: входные файлы и результаты обработки.',
    'data/input': 'Входные данные для обработки.',
    'data/output': 'Результаты работы программы.',
    'temp': 'Временные файлы, которые можно безопасно удалить.',
    'src/components/1': 'Вложенная папка компонента № 1 (дополнительное условие варианта 13).',
    'src/components/2': 'Вложенная папка компонента № 2 (дополнительное условие варианта 13).',
    'src/components/3': 'Вложенная папка компонента № 3 (дополнительное условие варианта 13).'
};

// Базовая структура из задания
const BASE_DIRECTORIES = [
    'src',
    'src/modules',
    'src/components',
    'src/utils',
    'data',
    'data/input',
    'data/output',
    'temp'
];

// Для нечётного варианта дополнительно создаём 3 вложенные папки
function getVariantDirectories() {
    return VARIANT % 2 === 1
        ? ['src/components/1', 'src/components/2', 'src/components/3']
        : [];
}

// Переводит относительный путь в абсолютный внутри project_N
function projectPath(relativePath) {
    return relativePath === ''
        ? PROJECT_ROOT
        : path.join(PROJECT_ROOT, ...relativePath.split('/'));
}

// Создаёт все папки структуры
async function createDirectories(directories) {
    for (const relativePath of directories) {
        await ensureDir(projectPath(relativePath));
        console.log(`📁 Создана папка: ${displayPath(projectPath(relativePath))}`);
    }
}

// Создаёт info.txt в каждой папке с описанием её назначения
async function createInfoFiles(directories) {
    for (const relativePath of directories) {
        const dirPath = projectPath(relativePath);
        const infoPath = path.join(dirPath, 'info.txt');
        const description = DIRECTORY_DESCRIPTIONS[relativePath]
            || 'Папка учебного проекта.';

        const content = [
            `Путь: ${PROJECT_NAME}/${relativePath}`.replace(/\/$/, ''),
            `Назначение: ${description}`,
            `Вариант: ${VARIANT}`
        ].join('\n') + '\n';

        try {
            await fsp.writeFile(infoPath, content, 'utf8');
        } catch (err) {
            throw wrapError(err, 'создание info.txt', displayPath(infoPath));
        }
    }
}

// Рекурсивно выводит дерево директории в консоль
async function printTree(root) {
    console.log(`\n${path.basename(root)}/`);

    async function walk(currentDir, prefix) {
        let entries;
        try {
            entries = await fsp.readdir(currentDir, { withFileTypes: true });
        } catch (err) {
            throw wrapError(err, 'чтение директории', displayPath(currentDir));
        }

        // Сначала папки, затем файлы; внутри группы — по алфавиту
        entries.sort((a, b) => {
            if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
            return a.name.localeCompare(b.name, 'ru');
        });

        for (let index = 0; index < entries.length; index++) {
            const entry = entries[index];
            const isLast = index === entries.length - 1;
            const branch = isLast ? '└── ' : '├── ';
            const fullPath = path.join(currentDir, entry.name);

            console.log(`${prefix}${branch}${entry.name}${entry.isDirectory() ? '/' : ''}`);

            if (entry.isDirectory()) {
                await walk(fullPath, prefix + (isLast ? '    ' : '│   '));
            }
        }
    }

    await walk(root, '');
}

// Перемещает temp внутрь data
async function moveTempIntoData() {
    const source = path.join(PROJECT_ROOT, 'temp');
    const destination = path.join(PROJECT_ROOT, 'data', 'temp');

    if (!(await pathExists(source))) {
        console.log('ℹ️ Папка temp уже перемещена или отсутствует.');
        return;
    }

    // На случай повторного запуска: старая data/temp могла остаться
    if (await pathExists(destination)) {
        await fsp.rm(destination, { recursive: true, force: true });
    }

    try {
        await fsp.rename(source, destination);
        console.log(`\n➡️ Папка temp перемещена в: ${displayPath(destination)}`);
    } catch (err) {
        throw wrapError(err, 'перемещение папки', displayPath(source));
    }
}

// Переименовывает data/output в data/results
async function renameOutputToResults() {
    const source = path.join(PROJECT_ROOT, 'data', 'output');
    const destination = path.join(PROJECT_ROOT, 'data', 'results');

    if (!(await pathExists(source))) {
        console.log('ℹ️ Папка data/output уже переименована или отсутствует.');
        return;
    }

    // При повторном запуске data/results уже существует.
    // Удаляем заново созданную data/output, чтобы не дублировать папки.
    if (await pathExists(destination)) {
        await fsp.rm(source, { recursive: true, force: true });
        console.log(`ℹ️ Папка ${displayPath(destination)} уже существует; повторно созданная data/output удалена.`);
        return;
    }

    try {
        await fsp.rename(source, destination);
        console.log(`✏️ Папка data/output переименована в: ${displayPath(destination)}`);
    } catch (err) {
        throw wrapError(err, 'переименование папки', displayPath(source));
    }
}

// Удаляет папку temp со всем содержимым
async function removeTempDirectory() {
    const tempPath = path.join(PROJECT_ROOT, 'data', 'temp');

    if (!(await pathExists(tempPath))) {
        console.log('ℹ️ Папка temp уже удалена.');
        return;
    }

    try {
        await fsp.rm(tempPath, { recursive: true, force: true });
        console.log(`🗑️ Папка temp удалена со всем содержимым: ${displayPath(tempPath)}`);
    } catch (err) {
        throw wrapError(err, 'удаление папки', displayPath(tempPath));
    }
}

async function main() {
    const variantDirectories = getVariantDirectories();
    const resultsPath = path.join(PROJECT_ROOT, 'data', 'results');

    // При повторном запуске data/output уже переименована в data/results,
    // поэтому заново её не создаём.
    const baseDirectories = (await pathExists(resultsPath))
        ? BASE_DIRECTORIES.filter((relativePath) => relativePath !== 'data/output')
        : BASE_DIRECTORIES;
    const allDirectories = [...baseDirectories, ...variantDirectories];

    // 1. Создание структуры каталогов
    console.log(`=== ЗАДАНИЕ 2: структура ${PROJECT_NAME} ===`);
    await ensureDir(PROJECT_ROOT);
    await createDirectories(allDirectories);

    // 2. info.txt в каждой папке (включая корневую)
    await createInfoFiles(['', ...allDirectories]);
    console.log('📄 В каждой папке создан файл info.txt');

    // 3. Дерево до изменений
    console.log('\n=== ДЕРЕВО ДО ИЗМЕНЕНИЙ ===');
    await printTree(PROJECT_ROOT);

    // 4. Перемещение temp внутрь data
    await moveTempIntoData();

    // 5. Переименование data/output -> data/results
    await renameOutputToResults();

    // 6. Удаление temp со всем содержимым
    await removeTempDirectory();

    // 7. Дерево после изменений
    console.log('\n=== ДЕРЕВО ПОСЛЕ ИЗМЕНЕНИЙ ===');
    await printTree(PROJECT_ROOT);
}

main().catch((err) => {
    console.error('❌ Ошибка задания 2:', err.message);
    if (err.operation) console.error(`   Операция: ${err.operation}`);
    if (err.code) console.error(`   Код: ${err.code}`);
    process.exitCode = 1;
});
