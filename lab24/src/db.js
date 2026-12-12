// Подключение к MongoDB: клиент инициализируется один раз при старте.
const { MongoClient } = require('mongodb');
const config = require('./config');

let client = null;
let db = null;

async function connect(uri = config.mongo.uri, dbName = config.mongo.dbName) {
    if (db) return db;
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    db = client.db(dbName);
    return db;
}

function getDb() {
    if (!db) throw new Error('MongoDB не подключена');
    return db;
}

function getClient() {
    return client;
}

async function close() {
    if (client) await client.close();
    client = null;
    db = null;
}

module.exports = { connect, getDb, getClient, close };
