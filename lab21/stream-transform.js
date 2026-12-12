#!/usr/bin/env node
// Задание 4: собственные Transform-потоки, objectMode и async iterator.

const { Transform, Readable, Writable } = require('stream');
const { pipeline } = require('stream/promises');
const { GROUP } = require('./utils');

// ---------- 1. UpperCaseTransform: строки → верхний регистр + префикс ----------
class UpperCaseTransform extends Transform {
    constructor(group = GROUP) {
        super();
        this.group = group;
    }

    _transform(chunk, encoding, callback) {
        callback(null, `[${this.group}] ${chunk.toString('utf8').toUpperCase()}`);
    }
}

// ---------- 2. JsonParserTransform: NDJSON → объекты (objectMode) ----------
class JsonParserTransform extends Transform {
    constructor() {
        super({ readableObjectMode: true });
        this.buffer = '';
    }

    _transform(chunk, encoding, callback) {
        this.buffer += chunk.toString('utf8');
        const lines = this.buffer.split('\n');
        this.buffer = lines.pop();
        try {
            for (const line of lines) {
                if (line.trim()) this.push(JSON.parse(line));
            }
            callback();
        } catch (err) {
            callback(err);
        }
    }

    _flush(callback) {
        try {
            if (this.buffer.trim()) this.push(JSON.parse(this.buffer));
            callback();
        } catch (err) {
            callback(err);
        }
    }
}

// ---------- 3. FilterTransform: фильтрация объектов ----------
class FilterTransform extends Transform {
    constructor(predicate) {
        super({ objectMode: true });
        this.predicate = predicate;
        this.processed = 0;
        this.kept = 0;
    }

    _transform(item, encoding, callback) {
        this.processed += 1;
        if (this.predicate(item)) {
            this.kept += 1;
            callback(null, item);
        } else {
            callback();
        }
    }
}

// ---------- 4. FormatTransform: объект → строка ----------
class FormatTransform extends Transform {
    constructor() {
        super({ writableObjectMode: true });
    }

    _transform(item, encoding, callback) {
        callback(null, `${item.id}\t${item.name}\t${item.group}\n`);
    }
}

function collectingWritable(prefix) {
    return new Writable({
        objectMode: true,
        write(item, encoding, callback) {
            console.log(`${prefix} ${JSON.stringify(item)}`);
            callback();
        }
    });
}

(async () => {
    // ---------- Демонстрация UpperCaseTransform ----------
    console.log('=== Демонстрация Transform-потока ===');
    const upper = new UpperCaseTransform();
    upper.on('data', (chunk) => console.log(`Выход: "${chunk}"`));
    for (const input of ['группа 478', 'студент матусевич']) {
        console.log(`Вход:  "${input}"`);
        upper.write(input);
    }
    upper.end();

    // ---------- Демонстрация JsonParserTransform ----------
    console.log('');
    console.log('=== Демонстрация JsonParserTransform ===');
    const studentsJson = [
        { id: 1, name: 'Иван', group: GROUP },
        { id: 2, name: 'Мария', group: '479' },
        { id: 3, name: 'Пётр', group: GROUP }
    ];
    const ndjson = studentsJson.map((item) => JSON.stringify(item)).join('\n') + '\n';
    const parser = new JsonParserTransform();
    const filter = new FilterTransform((student) => student.group === GROUP);
    parser.pipe(filter);
    filter.on('data', (student) => console.log(`[PARSED] ${JSON.stringify(student)}`));
    const parserDone = new Promise((resolve) => {
        filter.on('end', () => {
            console.log('✓ JSON разобран и отфильтрован');
            resolve();
        });
    });
    console.log('Читаем JSON по частям...');
    parser.write(ndjson.slice(0, 40));
    parser.write(ndjson.slice(40));
    parser.end();
    await parserDone;

    // ---------- Демонстрация Object Mode ----------
    console.log('');
    console.log('=== Демонстрация Object Mode ===');
    const objects = studentsJson;
    for (const item of objects) console.log(`[OBJECT] ${JSON.stringify(item)}`);
    console.log(`После фильтрации (только группа ${GROUP}):`);
    await pipeline(
        Readable.from(objects),
        new FilterTransform((student) => student.group === GROUP),
        collectingWritable('[OBJECT]')
    );

    // ---------- Демонстрация async iterator ----------
    console.log('');
    console.log('=== Демонстрация async iterator ===');
    const asyncSource = Readable.from(['Данные 1', 'Данные 2', 'Данные 3']);
    let index = 0;
    for await (const chunk of asyncSource) {
        index += 1;
        console.log(`[ASYNC] Получен чанк ${index}: "${chunk}"`);
    }
    console.log('[ASYNC] Поток завершён');

    // ---------- Цепочка Transform ----------
    console.log('');
    console.log('=== Цепочка Transform ===');
    console.log('Читаем → JsonParser → Filter → Format → UpperCase → Записываем');
    const lines = [];
    for (let i = 1; i <= 10; i += 1) {
        lines.push(JSON.stringify({
            id: i,
            name: `Студент ${i}`,
            group: i % 3 === 0 ? GROUP : '479'
        }));
    }
    const chainFilter = new FilterTransform((student) => student.group === GROUP);
    await pipeline(
        Readable.from([lines.join('\n') + '\n']),
        new JsonParserTransform(),
        chainFilter,
        new FormatTransform(),
        new UpperCaseTransform(),
        new Writable({
            write(chunk, encoding, callback) {
                console.log(`[CHAIN] ${chunk.toString('utf8').trimEnd()}`);
                callback();
            }
        })
    );
    console.log(`✓ Обработано ${chainFilter.processed} строк, отфильтровано ${chainFilter.processed - chainFilter.kept}`);
})();
