// Общие константы и помощники для лабораторной работы №20 (модуль http).

const GROUP = 'ББМО-01-23';
// HTTP-заголовки допускают только Latin-1, поэтому в X-Group группа записана транслитом.
const GROUP_HEADER = 'BBMO-01-23';
const STUDENT = 'Матусевич Илья Михайлович';

function timestamp(date = new Date()) {
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function log(req, status) {
    console.log(`[${timestamp()}] [${GROUP}] ${req.method} ${req.url} ${status}`);
}

function sendHtml(res, status, html) {
    res.writeHead(status, {
        'Content-Type': 'text/html; charset=utf-8',
        'X-Group': GROUP_HEADER
    });
    res.end(html);
}

function sendJson(res, status, data) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Group': GROUP_HEADER
    });
    res.end(JSON.stringify(data, null, 2));
}

// Читает тело запроса, но не больше limit байт.
function readBody(req, limit = 1024 * 1024) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        let tooLarge = false;

        req.on('data', (chunk) => {
            if (tooLarge) return;
            size += chunk.length;
            if (size > limit) {
                tooLarge = true;
                const err = new Error('Payload Too Large');
                err.code = 'LIMIT_EXCEEDED';
                reject(err);
                return;
            }
            chunks.push(chunk);
        });

        req.on('end', () => {
            if (!tooLarge) resolve(Buffer.concat(chunks));
        });
        req.on('error', reject);
    });
}

// Разбирает тело по Content-Type.
function parseBody(buffer, contentType = '') {
    const text = buffer.toString('utf8');

    if (contentType.includes('application/json')) {
        try {
            return { type: 'json', value: JSON.parse(text || '{}') };
        } catch (err) {
            const error = new Error('Некорректный JSON');
            error.status = 400;
            throw error;
        }
    }

    if (contentType.includes('application/x-www-form-urlencoded')) {
        return { type: 'form', value: Object.fromEntries(new URLSearchParams(text)) };
    }

    if (contentType.includes('text/plain')) {
        return { type: 'text', value: text };
    }

    return { type: 'binary', value: buffer };
}

function page(title, content) {
    return `<!DOCTYPE html>
<html lang="ru">
<head><meta charset="utf-8"><title>${title}</title></head>
<body>
<h1>=== ${title} ===</h1>
${content}
</body>
</html>`;
}

module.exports = { GROUP, GROUP_HEADER, STUDENT, timestamp, log, sendHtml, sendJson, readBody, parseBody, page };
