// Модель студента: валидация на уровне приложения и JSON Schema для MongoDB.
const GROUP_PATTERN = /^ББМО-\d{2}-\d{2}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = 'ValidationError';
        this.status = 400;
        this.code = 'VALIDATION_ERROR';
    }
}

function validateStudent(data, { partial = false } = {}) {
    const result = {};
    const errors = [];

    if (!partial || data.name !== undefined) {
        const name = typeof data.name === 'string' ? data.name.trim() : '';
        if (name.length < 2 || name.length > 100) errors.push('name: от 2 до 100 символов');
        result.name = name;
    }

    if (!partial || data.group_name !== undefined) {
        const group = typeof data.group_name === 'string' ? data.group_name.trim() : '';
        if (!GROUP_PATTERN.test(group)) errors.push('group_name не соответствует формату ББМО-XX-XX');
        result.group_name = group;
    }

    if (!partial || data.course !== undefined) {
        const course = Number(data.course);
        if (!Number.isInteger(course) || course < 1 || course > 4) errors.push('course: целое от 1 до 4');
        result.course = course;
    }

    if (data.grade !== undefined) {
        if (data.grade === null) {
            result.grade = null;
        } else {
            const grade = Number(data.grade);
            if (!Number.isFinite(grade) || grade < 0 || grade > 5) errors.push('grade: от 0 до 5 или null');
            result.grade = grade;
        }
    }

    if (data.email !== undefined) {
        const email = typeof data.email === 'string' ? data.email.trim() : '';
        if (!EMAIL_PATTERN.test(email)) errors.push('email: неверный формат');
        result.email = email;
    }

    if (errors.length) throw new ValidationError(errors.join('; '));
    return result;
}

// Валидатор коллекции на стороне MongoDB.
const studentJsonSchema = {
    $jsonSchema: {
        bsonType: 'object',
        required: ['name', 'group_name', 'course'],
        properties: {
            name: { bsonType: 'string', minLength: 2, maxLength: 100 },
            group_name: { bsonType: 'string', pattern: '^ББМО-[0-9]{2}-[0-9]{2}$' },
            course: { bsonType: ['int', 'double', 'long', 'decimal'], minimum: 1, maximum: 4 },
            grade: { bsonType: ['int', 'double', 'long', 'decimal', 'null'], minimum: 0, maximum: 5 },
            email: { bsonType: ['string', 'null'] }
        }
    }
};

module.exports = { validateStudent, ValidationError, studentJsonSchema, GROUP_PATTERN };
