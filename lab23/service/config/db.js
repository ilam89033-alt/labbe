// Подключение к MongoDB.
const { MongoClient } = require('mongodb');
const config = require('./index');

let client = null;
let db = null;

async function connect() {
    if (db) return db;
    client = new MongoClient(config.mongo.uri, { serverSelectionTimeoutMS: 5000 });
    await client.connect();
    db = client.db(config.mongo.dbName);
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
