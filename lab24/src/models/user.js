// Модель пользователя: инкапсулирует работу с MongoDB и валидацию.
const { ObjectId } = require('mongodb');
const Joi = require('joi');
const { getDb } = require('../db');
const { ValidationError, NotFoundError } = require('../errors');
const metrics = require('../metrics');

const GROUP_PATTERN = /^ББМО-\d{2}-\d{2}$/;

const messages = {
    'any.required': 'поле обязательно',
    'string.empty': 'поле не может быть пустым',
    'string.min': 'минимум {#limit} символа',
    'string.max': 'максимум {#limit} символов',
    'string.email': 'неверный формат',
    'string.pattern.base': 'неверный формат',
    'number.base': 'должно быть числом',
    'number.integer': 'должно быть целым числом',
    'number.min': 'должно быть не меньше {#limit}',
    'number.max': 'должно быть не больше {#limit}',
    'any.only': 'недопустимое значение',
    'object.min': 'нужно хотя бы одно поле'
};

const userCreateSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100).required()
        .messages({ 'string.min': 'минимум 2 символа' }),
    email: Joi.string().trim().lowercase().email().required(),
    group_name: Joi.string().trim().pattern(GROUP_PATTERN).required()
        .messages({ 'string.pattern.base': 'формат ББМО-XX-XX' }),
    age: Joi.number().integer().min(16).max(100).required(),
    course: Joi.number().integer().min(1).max(4),
    password: Joi.string().min(6).max(72),
    role: Joi.string().valid('user', 'admin', 'moderator')
}).messages(messages);

const userUpdateSchema = Joi.object({
    name: Joi.string().trim().min(2).max(100),
    email: Joi.string().trim().lowercase().email(),
    group_name: Joi.string().trim().pattern(GROUP_PATTERN)
        .messages({ 'string.pattern.base': 'формат ББМО-XX-XX' }),
    age: Joi.number().integer().min(16).max(100),
    course: Joi.number().integer().min(1).max(4),
    password: Joi.string().min(6).max(72),
    role: Joi.string().valid('user', 'admin', 'moderator')
}).min(1).messages(messages);

const userQuerySchema = Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    sort: Joi.string().valid('name', '-name', 'age', '-age', 'course', '-course', 'created_at', '-created_at').default('-created_at'),
    group_name: Joi.string().trim().pattern(GROUP_PATTERN),
    course: Joi.number().integer().min(1).max(4),
    age_min: Joi.number().integer().min(16).max(100),
    age_max: Joi.number().integer().min(16).max(100),
    search: Joi.string().trim().max(100)
}).messages(messages);

const PASSWORD_FIELDS = { password_hash: 0 };

class User {
    static collection(db = getDb()) {
        return db.collection('users');
    }

    static validate(data, schema = userCreateSchema) {
        const { error, value } = schema.validate(data || {}, { abortEarly: false, stripUnknown: true });
        if (error) {
            throw new ValidationError(error.details.map((d) => ({
                field: d.path.join('.'),
                message: d.message
            })));
        }
        return value;
    }

    static async findAll(options = {}) {
        const query = this.validate(options, userQuerySchema);
        const { page, limit, sort, group_name, course, age_min, age_max, search } = query;

        const filter = { deleted_at: null };
        if (group_name) filter.group_name = group_name;
        if (course) filter.course = course;
        if (age_min !== undefined || age_max !== undefined) {
            filter.age = {};
            if (age_min !== undefined) filter.age.$gte = age_min;
            if (age_max !== undefined) filter.age.$lte = age_max;
        }

        let projection = { ...PASSWORD_FIELDS };
        let sortSpec;
        if (search) {
            filter.$text = { $search: search };
            projection = { ...projection, score: { $meta: 'textScore' } };
            sortSpec = { score: { $meta: 'textScore' } };
        } else if (sort) {
            const field = sort.replace(/^-/, '');
            sortSpec = { [field]: sort.startsWith('-') ? -1 : 1 };
        } else {
            sortSpec = { created_at: -1 };
        }

        const total = await this.collection().countDocuments(filter);
        const data = await this.collection()
            .find(filter, { projection })
            .sort(sortSpec)
            .skip((page - 1) * limit)
            .limit(limit)
            .toArray();
        metrics.recordDbOp();

        return {
            data,
            pagination: { total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) }
        };
    }

    static async findById(id) {
        if (!ObjectId.isValid(id)) throw new NotFoundError('User not found');
        metrics.recordDbOp();
        const user = await this.collection().findOne(
            { _id: new ObjectId(id), deleted_at: null },
            { projection: PASSWORD_FIELDS }
        );
        if (!user) throw new NotFoundError('User not found');
        return user;
    }

    // Возвращает документ вместе с password_hash (только для аутентификации).
    static async findByEmail(email, { withPassword = false } = {}) {
        metrics.recordDbOp();
        const projection = withPassword ? {} : PASSWORD_FIELDS;
        return this.collection().findOne(
            { email: String(email).toLowerCase(), deleted_at: null },
            { projection }
        );
    }

    static async create(data, extra = {}) {
        const value = this.validate(data);
        const now = new Date();
        const doc = {
            ...value,
            ...extra,
            role: value.role || 'user',
            created_at: now,
            updated_at: now,
            deleted_at: null
        };
        delete doc.password;
        metrics.recordDbOp();
        const result = await this.collection().insertOne(doc);
        return this.findById(result.insertedId.toString());
    }

    static async update(id, data, extra = {}) {
        if (!ObjectId.isValid(id)) throw new NotFoundError('User not found');
        const value = this.validate(data, userUpdateSchema);
        delete value.password;
        const update = { ...value, ...extra, updated_at: new Date() };
        metrics.recordDbOp();
        const result = await this.collection().findOneAndUpdate(
            { _id: new ObjectId(id), deleted_at: null },
            { $set: update },
            { returnDocument: 'after', projection: PASSWORD_FIELDS }
        );
        if (!result) throw new NotFoundError('User not found');
        return result;
    }

    static async delete(id, { hard = false } = {}) {
        if (!ObjectId.isValid(id)) throw new NotFoundError('User not found');
        metrics.recordDbOp();
        const filter = { _id: new ObjectId(id) };
        const result = hard
            ? await this.collection().deleteOne(filter)
            : await this.collection().updateOne(filter, { $set: { deleted_at: new Date() } });
        if (result.deletedCount === 0 && result.modifiedCount === 0) {
            throw new NotFoundError('User not found');
        }
        return { deleted: true, hard };
    }

    static async stats() {
        metrics.recordDbOp();
        const rows = await this.collection().aggregate([
            { $match: { deleted_at: null } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    averageAge: { $avg: '$age' }
                }
            }
        ]).toArray();
        const summary = rows[0] || { total: 0, averageAge: null };

        const byGroupRows = await this.collection().aggregate([
            { $match: { deleted_at: null } },
            { $group: { _id: '$group_name', count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
        ]).toArray();
        const byCourseRows = await this.collection().aggregate([
            { $match: { deleted_at: null, course: { $ne: null } } },
            { $group: { _id: '$course', count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
        ]).toArray();

        const byGroup = {};
        for (const row of byGroupRows) byGroup[row._id] = row.count;
        const byCourse = {};
        for (const row of byCourseRows) byCourse[row._id] = row.count;

        return {
            total: summary.total,
            averageAge: summary.averageAge === null ? null : Number(summary.averageAge.toFixed(2)),
            byGroup,
            byCourse
        };
    }

    static async exportAll() {
        metrics.recordDbOp();
        return this.collection()
            .find({ deleted_at: null }, { projection: PASSWORD_FIELDS })
            .sort({ created_at: 1 })
            .toArray();
    }
}

module.exports = User;
module.exports.userCreateSchema = userCreateSchema;
module.exports.userUpdateSchema = userUpdateSchema;
module.exports.userQuerySchema = userQuerySchema;
module.exports.GROUP_PATTERN = GROUP_PATTERN;
