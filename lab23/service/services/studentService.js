// Бизнес-логика студентов: DAO + инвалидация кэша.
const cache = require('../cache');

let dao = null;

function init(instance) {
    dao = instance;
}

function getDao() {
    if (!dao) throw new Error('DAO не инициализирован');
    return dao;
}

async function list(options) {
    return getDao().findAll(options);
}

async function get(id) {
    return getDao().findById(id);
}

async function create(data) {
    const doc = await getDao().create(data);
    cache.invalidate();
    return doc;
}

async function update(id, data) {
    const doc = await getDao().update(id, data);
    cache.invalidate();
    return doc;
}

async function remove(id) {
    const result = await getDao().delete(id);
    cache.invalidate();
    return result;
}

async function search(query) {
    return getDao().search(query);
}

async function stats() {
    return getDao().getStats();
}

async function batch(items) {
    const result = await getDao().batchCreate(items);
    cache.invalidate();
    return result;
}

module.exports = { init, list, get, create, update, remove, search, stats, batch };
