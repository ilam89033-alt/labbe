// Простые метрики в формате Prometheus.
const state = {
    requests: new Map(), // key: method|path|status -> count
    durationSum: 0,
    durationCount: 0,
    dbOps: 0,
    authFailures: 0
};

function recordRequest(method, path, status, durationMs) {
    const key = `${method}|${path}|${status}`;
    state.requests.set(key, (state.requests.get(key) || 0) + 1);
    state.durationSum += durationMs;
    state.durationCount += 1;
}

function recordDbOp() {
    state.dbOps += 1;
}

function recordAuthFailure() {
    state.authFailures += 1;
}

function prometheus() {
    const lines = [];
    lines.push('# HELP http_requests_total Total HTTP requests');
    lines.push('# TYPE http_requests_total counter');
    for (const [key, count] of state.requests) {
        const [method, path, status] = key.split('|');
        lines.push(`http_requests_total{method="${method}",path="${path}",status="${status}"} ${count}`);
    }
    lines.push('# HELP http_request_duration_seconds_sum Total request time');
    lines.push('# TYPE http_request_duration_seconds_sum counter');
    lines.push(`http_request_duration_seconds_sum ${(state.durationSum / 1000).toFixed(3)}`);
    lines.push('# HELP http_request_duration_seconds_count Requests measured');
    lines.push('# TYPE http_request_duration_seconds_count counter');
    lines.push(`http_request_duration_seconds_count ${state.durationCount}`);
    lines.push('# HELP mongodb_operations_total Operations executed on MongoDB');
    lines.push('# TYPE mongodb_operations_total counter');
    lines.push(`mongodb_operations_total ${state.dbOps}`);
    lines.push('# HELP auth_failures_total Failed authentication attempts');
    lines.push('# TYPE auth_failures_total counter');
    lines.push(`auth_failures_total ${state.authFailures}`);
    return lines.join('\n') + '\n';
}

function reset() {
    state.requests.clear();
    state.durationSum = 0;
    state.durationCount = 0;
    state.dbOps = 0;
    state.authFailures = 0;
}

module.exports = { recordRequest, recordDbOp, recordAuthFailure, prometheus, reset };
