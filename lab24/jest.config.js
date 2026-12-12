module.exports = {
    testEnvironment: 'node',
    testTimeout: 120000,
    collectCoverageFrom: [
        'src/**/*.js',
        '!src/app.js',
        '!src/config.js',
        '!src/docs/**'
    ],
    coverageThreshold: {
        global: { statements: 80, branches: 60, functions: 80, lines: 80 }
    }
};
