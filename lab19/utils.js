// Общие константы и форматтеры для лабораторной работы №19 (модуль events).

const GROUP = 'ББМО-01-23';

function section(title) {
    console.log('');
    console.log(`=== ${title} ===`);
}

function subsection(title) {
    console.log('');
    console.log(`--- ${title} ---`);
}

// Русская форма множественного числа: plural(2, ['вызов', 'вызова', 'вызовов']) -> 'вызова'.
function plural(count, forms) {
    const n = Math.abs(count) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
}

module.exports = { GROUP, section, subsection, plural };
