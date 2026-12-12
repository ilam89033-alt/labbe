// In-memory кэш GET-запросов с TTL и статистикой.
const TTL = 60 * 1000;
const store = new Map();
const counters = { hits: 0, misses: 0 };

function get(key) {
    const entry = store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expires) {
        store.delete(key);
        return null;
    }
    return entry.value;
}

function set(key, value) {
    store.set(key, { value, expires: Date.now() + TTL });
}

function invalidate() {
    store.clear();
}

function markHit() {
    counters.hits += 1;
}

function markMiss() {
    counters.misses += 1;
}

function stats() {
    const total = counters.hits + counters.misses;
    return {
        size: store.size,
        ttl: TTL / 1000,
        hits: counters.hits,
        misses: counters.misses,
        hitRate: total ? Number((counters.hits / total).toFixed(2)) : 0
    };
}

module.exports = { get, set, invalidate, markHit, markMiss, stats };
