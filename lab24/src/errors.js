// Классы ошибок приложения.
class AppError extends Error {
    constructor(status, message, details) {
        super(message);
        this.name = this.constructor.name;
        this.status = status;
        if (details) this.details = details;
    }
}

class ValidationError extends AppError {
    constructor(details) {
        super(400, 'Validation failed', details);
    }
}

class NotFoundError extends AppError {
    constructor(message = 'User not found') {
        super(404, message);
    }
}

class ConflictError extends AppError {
    constructor(message = 'Email already exists') {
        super(409, message);
    }
}

class UnauthorizedError extends AppError {
    constructor(message = 'Unauthorized') {
        super(401, message);
    }
}

class ForbiddenError extends AppError {
    constructor(message = 'Forbidden') {
        super(403, message);
    }
}

module.exports = {
    AppError,
    ValidationError,
    NotFoundError,
    ConflictError,
    UnauthorizedError,
    ForbiddenError
};
