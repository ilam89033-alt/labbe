// Юнит-тесты сервиса пользователей (модель замокана).
jest.mock('../../src/models/user', () => ({
    findAll: jest.fn(),
    findById: jest.fn(),
    findByEmail: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    stats: jest.fn(),
    exportAll: jest.fn()
}));
jest.mock('../../src/services/mailService', () => ({ send: jest.fn() }));

const User = require('../../src/models/user');
const mail = require('../../src/services/mailService');
const service = require('../../src/services/userService');
const { ConflictError, ForbiddenError, NotFoundError } = require('../../src/errors');

beforeEach(() => jest.clearAllMocks());

describe('createUser', () => {
    test('отклоняет дубликат email', async () => {
        User.findByEmail.mockResolvedValue({ _id: '1', email: 'a@b.c' });
        await expect(service.createUser({ email: 'a@b.c' }))
            .rejects.toBeInstanceOf(ConflictError);
        expect(User.create).not.toHaveBeenCalled();
    });

    test('хэширует пароль и отправляет письмо', async () => {
        User.findByEmail.mockResolvedValue(null);
        User.create.mockImplementation(async (payload, extra) => ({
            _id: '2', email: payload.email, name: payload.name, password_hash: extra.password_hash
        }));
        const user = await service.createUser({ name: 'Иван', email: 'ivan@example.com', password: 'secret1' });

        expect(User.create).toHaveBeenCalledTimes(1);
        const [payload, extra] = User.create.mock.calls[0];
        expect(payload.password).toBeUndefined();
        expect(extra.password_hash).toMatch(/^\$2[aby]\$/);
        expect(mail.send).toHaveBeenCalledWith('ivan@example.com', expect.any(String), expect.any(String));
        expect(user._id).toBe('2');
    });
});

describe('updateUser', () => {
    test('запрещает обновление чужого профиля', async () => {
        User.findById.mockResolvedValue({ _id: 'aaa', email: 'old@example.com' });
        await expect(service.updateUser('aaa', { name: 'X' }, { userId: 'bbb', role: 'user' }))
            .rejects.toBeInstanceOf(ForbiddenError);
    });

    test('проверяет уникальность нового email', async () => {
        User.findById.mockResolvedValue({ _id: 'aaa', email: 'old@example.com' });
        User.findByEmail.mockResolvedValue({ _id: 'ccc', email: 'new@example.com' });
        await expect(service.updateUser('aaa', { email: 'new@example.com' }, { userId: 'aaa', role: 'user' }))
            .rejects.toBeInstanceOf(ConflictError);
    });

    test('обновляет данные', async () => {
        User.findById.mockResolvedValue({ _id: 'aaa', email: 'old@example.com' });
        User.update.mockResolvedValue({ _id: 'aaa', name: 'Новое' });
        const user = await service.updateUser('aaa', { name: 'Новое' }, { userId: 'aaa', role: 'user' });
        expect(user.name).toBe('Новое');
        expect(User.update).toHaveBeenCalledWith('aaa', { name: 'Новое' }, {});
    });
});

describe('deleteUser и поиск', () => {
    test('удаляет пользователя', async () => {
        User.delete.mockResolvedValue({ deleted: true, hard: false });
        const result = await service.deleteUser('aaa');
        expect(result.deleted).toBe(true);
    });

    test('возвращает количество найденных при поиске', async () => {
        User.findAll.mockResolvedValue({ data: [{ name: 'Иван' }, { name: 'Иван Иванов' }], pagination: {} });
        const result = await service.searchUsers('Иван');
        expect(result.found).toBe(2);
        expect(User.findAll).toHaveBeenCalledWith(expect.objectContaining({ search: 'Иван' }));
    });

    test('пробрасывает ошибку модели', async () => {
        User.findById.mockRejectedValue(new NotFoundError());
        await expect(service.getUser('zzz')).rejects.toBeInstanceOf(NotFoundError);
    });
});

describe('getStats и экспорт', () => {
    test('возвращает статистику', async () => {
        User.stats.mockResolvedValue({ total: 5, averageAge: 20 });
        const stats = await service.getStats();
        expect(stats.total).toBe(5);
    });

    test('формирует CSV с экранированием', async () => {
        User.exportAll.mockResolvedValue([
            { _id: '1', name: 'Иван, "мл."', email: 'ivan@example.com', group_name: 'ББМО-01-23', age: 20, course: 2, role: 'user', created_at: '2024-01-01' }
        ]);
        const csv = await service.exportCsv();
        const lines = csv.split('\n');
        expect(lines[0]).toBe('_id,name,email,group_name,age,course,role,created_at');
        expect(lines[1]).toContain('"Иван, ""мл."""');
    });
});
