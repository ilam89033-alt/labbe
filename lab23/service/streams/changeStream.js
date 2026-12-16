// Обработчик Change Stream: логирует изменения и рассылает их в WebSocket.
function startChangeStream(db, broadcast) {
    const stream = db.collection('students').watch([], { fullDocument: 'updateLookup' });

    (async () => {
        for await (const change of stream) {
            const doc = change.fullDocument || change.documentKey || {};
            const document = change.operationType === 'delete'
                ? { _id: doc._id }
                : { _id: doc._id, name: doc.name, grade: doc.grade };
            const message = {
                type: 'change',
                operation: change.operationType,
                document,
                at: new Date().toISOString()
            };
            console.log(`[CHANGE] ${change.operationType}: ${JSON.stringify(document)}`);
            broadcast(message);
        }
    })().catch((err) => {
        if (err.name !== 'MongoServerError' || !/closed/i.test(err.message)) {
            console.error('[CHANGE] stream error:', err.message);
        }
    });

    return stream;
}

module.exports = { startChangeStream };
