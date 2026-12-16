// DAO для коллекции students: инкапсулирует все запросы к MongoDB.
const { ObjectId } = require('mongodb');
const { validateStudent, ValidationError } = require('../models/student');
const metrics = require('../metrics');

function notFound(message = 'Студент не найден') {
    const err = new Error(message);
    err.status = 404;
    err.code = 'NOT_FOUND';
    return err;
}

class StudentDao {
    constructor(db, client) {
        this.collection = db.collection('students');
        this.client = client;
    }

    // Обёртка для метрик и журнала операций.
    async run(operation, fn) {
        const started = Date.now();
        try {
            const result = await fn();
            metrics.record(operation, Date.now() - started, false);
            return result;
        } catch (err) {
            metrics.record(operation, Date.now() - started, true);
            throw err;
        }
    }

    async create(data) {
        const v = validateStudent(data);
        const doc = { ...v, created_at: new Date() };
        if (doc.email === undefined) delete doc.email;
        const result = await this.run('insertOne students', () => this.collection.insertOne(doc));
        return this.findById(result.insertedId.toString());
    }

    async findById(id) {
        if (!ObjectId.isValid(id)) throw new ValidationError('id: неверный ObjectId');
        const doc = await this.run('findOne students', () => this.collection.findOne({ _id: new ObjectId(id) }));
        if (!doc) throw notFound();
        return doc;
    }

    async findAll(options = {}) {
        const limit = Math.min(Math.max(Number(options.limit) || 10, 1), 100);
        const offset = Math.max(Number(options.offset) || 0, 0);

        const filter = {};
        if (options.group_name) filter.group_name = options.group_name;
        if (options.course) filter.course = Number(options.course);
        if (options.grade_min !== undefined || options.grade_max !== undefined) {
            filter.grade = {};
            if (options.grade_min !== undefined) filter.grade.$gte = Number(options.grade_min);
            if (options.grade_max !== undefined) filter.grade.$lte = Number(options.grade_max);
        }

        const sortMap = {
            name: { name: 1 },
            name_desc: { name: -1 },
            grade: { grade: 1 },
            grade_desc: { grade: -1 },
            created: { created_at: -1 }
        };
        const sort = sortMap[options.sort] || { _id: 1 };

        const total = await this.run('countDocuments students', () => this.collection.countDocuments(filter));
        const data = await this.run('find students', () =>
            this.collection.find(filter).sort(sort).skip(offset).limit(limit).toArray());

        const pages = Math.max(1, Math.ceil(total / limit));
        return {
            data,
            pagination: { total, limit, offset, page: Math.floor(offset / limit) + 1, pages }
        };
    }

    async update(id, data) {
        if (!ObjectId.isValid(id)) throw new ValidationError('id: неверный ObjectId');
        const v = validateStudent(data, { partial: true });
        if (!Object.keys(v).length) throw new ValidationError('Нет полей для обновления');

        const result = await this.run('updateOne students', () =>
            this.collection.updateOne({ _id: new ObjectId(id) }, { $set: v }));
        if (result.matchedCount === 0) throw notFound();
        return this.findById(id);
    }

    async delete(id) {
        if (!ObjectId.isValid(id)) throw new ValidationError('id: неверный ObjectId');
        const result = await this.run('deleteOne students', () =>
            this.collection.deleteOne({ _id: new ObjectId(id) }));
        if (result.deletedCount === 0) throw notFound();
        return { deleted: result.deletedCount };
    }

    async search(query) {
        const text = String(query || '').trim();
        if (!text) throw new ValidationError('q: пустой поисковый запрос');

        const data = await this.run('text search students', () =>
            this.collection.find(
                { $text: { $search: text } },
                { projection: { name: 1, group_name: 1, grade: 1, score: { $meta: 'textScore' } } }
            ).sort({ score: { $meta: 'textScore' } }).limit(20).toArray());

        return { found: data.length, data };
    }

    async getStats() {
        const [summary] = await this.run('aggregate students (summary)', () =>
            this.collection.aggregate([
                { $group: { _id: null, total: { $sum: 1 }, avgGrade: { $avg: '$grade' }, minGrade: { $min: '$grade' }, maxGrade: { $max: '$grade' } } }
            ]).toArray());

        const groupRows = await this.run('aggregate students (byGroup)', () =>
            this.collection.aggregate([
                { $group: { _id: '$group_name', count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]).toArray());

        const courseRows = await this.run('aggregate students (byCourse)', () =>
            this.collection.aggregate([
                { $group: { _id: '$course', count: { $sum: 1 } } },
                { $sort: { _id: 1 } }
            ]).toArray());

        const byGroup = {};
        for (const row of groupRows) byGroup[row._id] = row.count;
        const byCourse = {};
        for (const row of courseRows) byCourse[row._id] = row.count;

        return {
            total: summary ? summary.total : 0,
            averageGrade: summary && summary.avgGrade !== null ? Number(summary.avgGrade.toFixed(2)) : null,
            minGrade: summary ? summary.minGrade : null,
            maxGrade: summary ? summary.maxGrade : null,
            byGroup,
            byCourse
        };
    }

    // Массовая вставка в транзакции: при ошибке откатываются все документы.
    async batchCreate(items) {
        if (!Array.isArray(items) || items.length === 0) {
            throw new ValidationError('Ожидается непустой массив студентов');
        }
        const docs = items.map((item) => {
            const v = validateStudent(item);
            const doc = { ...v, created_at: new Date() };
            if (doc.email === undefined) delete doc.email;
            return doc;
        });

        const session = this.client.startSession();
        try {
            session.startTransaction();
            metrics.record('BEGIN TRANSACTION', 0, false);
            const result = await this.collection.insertMany(docs, { session });
            await session.commitTransaction();
            metrics.record('COMMIT', 0, false);
            return { inserted: Object.keys(result.insertedIds).length, transaction: 'committed' };
        } catch (err) {
            await session.abortTransaction();
            metrics.record('ROLLBACK', 0, true);
            err.message = `${err.message} (транзакция откачена)`;
            throw err;
        } finally {
            await session.endSession();
        }
    }
}

module.exports = StudentDao;
