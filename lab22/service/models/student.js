// Модель студента: структура данных и валидация.
const GROUP_PATTERN = /^ББМО-\d{2}-\d{2}$/;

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
            if (!Number.isFinite(grade) || grade < 0 || grade > 5) errors.push('grade: от 0 до 5 или NULL');
            result.grade = grade;
        }
    }

    if (errors.length) throw new ValidationError(errors.join('; '));
    return result;
}

module.exports = { validateStudent, ValidationError, GROUP_PATTERN };
