// Шина событий приложения (например, для WebSocket-уведомлений).
const { EventEmitter } = require('events');

module.exports = new EventEmitter();
