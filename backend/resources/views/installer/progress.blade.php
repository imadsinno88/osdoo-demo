<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>Installing OSDOO&hellip;</title>
    <style>
        :root {
            color-scheme: light;
            --bg: #f4f0e8;
            --card: #fffaf0;
            --ink: #1e2722;
            --muted: #6b6f6a;
            --line: #dfd4bf;
            --accent: #0f766e;
            --danger: #b42318;
            --ok: #16703c;
        }
        * { box-sizing: border-box; }
        body {
            margin: 0; min-height: 100vh;
            background:
                radial-gradient(circle at top left, rgba(15,118,110,.18), transparent 34rem),
                linear-gradient(135deg, #f7efe1 0%, var(--bg) 45%, #e8f1ea 100%);
            color: var(--ink);
            font-family: Georgia, "Times New Roman", serif;
        }
        main {
            width: min(920px, calc(100% - 32px));
            margin: 0 auto; padding: 56px 0;
        }
        .card {
            background: rgba(255,250,240,.94);
            border: 1px solid var(--line);
            border-radius: 24px;
            box-shadow: 0 26px 80px rgba(45,38,24,.14);
            overflow: hidden;
        }
        .header { padding: 34px; border-bottom: 1px solid var(--line); }
        .content { padding: 34px; }
        .eyebrow {
            margin: 0 0 10px; color: var(--accent);
            font: 700 12px/1.2 Verdana, sans-serif;
            letter-spacing: .16em; text-transform: uppercase;
        }
        h1 { margin: 0; font-size: clamp(32px,6vw,56px); line-height: .95; }
        h2 { margin: 0 0 18px; font-size: 28px; }
        p { color: var(--muted); font-size: 17px; line-height: 1.65; }
        a { color: var(--accent); }

        .grid { display: grid; gap: 12px; }
        .step-row {
            display: flex; gap: 14px; align-items: center;
            border: 1px solid var(--line); border-radius: 16px;
            padding: 14px 16px; background: #fffdf7;
            transition: border-color .3s, background .3s;
        }
        .step-row.active { border-color: var(--accent); background: #f0faf8; }
        .step-row.done { border-color: #b8e0d4; }
        .step-row.fail { border-color: #ffc9c2; background: #fff5f4; }

        .step-icon {
            flex: 0 0 36px; height: 36px; border-radius: 50%;
            display: flex; align-items: center; justify-content: center;
            font-size: 16px; font-weight: 700;
            border: 2px solid var(--line); color: var(--muted); background: #fff;
            transition: all .3s;
        }
        .step-row.active .step-icon {
            border-color: var(--accent); color: var(--accent); background: #e6f7f5;
        }
        .step-row.done .step-icon {
            border-color: var(--ok); color: #fff; background: var(--ok);
        }
        .step-row.fail .step-icon {
            border-color: var(--danger); color: #fff; background: var(--danger);
        }

        .step-label { font: 700 15px/1.3 Verdana, sans-serif; }
        .step-detail { color: var(--muted); font: 13px/1.4 Verdana, sans-serif; margin-top: 2px; }

        @keyframes spin {
            to { transform: rotate(360deg); }
        }
        .spinner {
            width: 18px; height: 18px;
            border: 3px solid var(--line); border-top-color: var(--accent);
            border-radius: 50%; animation: spin .7s linear infinite;
        }

        .actions {
            display: flex; flex-wrap: wrap; gap: 12px; margin-top: 26px;
        }
        button, .button {
            border: 0; border-radius: 999px; padding: 13px 20px;
            background: var(--accent); color: #fff; cursor: pointer;
            display: inline-flex; font: 700 14px/1 Verdana, sans-serif;
            text-decoration: none; transition: opacity .15s;
        }
        .button.secondary { background: #ebe2d1; color: var(--ink); }
        .button:hover { opacity: .85; }

        .success-box {
            border: 1px solid #b8e0d4; border-radius: 16px;
            padding: 24px; background: #f0faf8; margin-top: 24px;
        }
        .success-box h2 { color: var(--ok); margin-bottom: 8px; }
        .success-box .info-row {
            display: flex; gap: 10px; align-items: baseline;
            padding: 6px 0; font: 15px/1.5 Verdana, sans-serif;
        }
        .success-box .info-label {
            font-weight: 700; min-width: 120px; color: var(--ink);
        }
        .success-box .info-value { color: var(--muted); word-break: break-all; }

        .error-box {
            border: 1px solid #ffc9c2; border-radius: 16px;
            padding: 24px; background: #fff5f4; margin-top: 24px;
        }
        .error-box h2 { color: var(--danger); margin-bottom: 8px; }
        .error-box p { color: #6b3a35; }

        #result-area { display: none; }

        @media (max-width: 720px) {
            main { padding: 24px 0; }
            .header, .content { padding: 24px; }
        }
    </style>
</head>
<body>
<main>
    <section class="card">
        <div class="header">
            <p class="eyebrow">OSDOO Web Installer</p>
            <h1 id="page-title">Installing OSDOO&hellip;</h1>
            <p id="page-subtitle">Please wait while the platform is being set up. Do not close this tab.</p>
        </div>

        <div class="content">
            <div class="grid" id="steps">
                <div class="step-row" data-step="db">
                    <div class="step-icon">1</div>
                    <div>
                        <div class="step-label">Test database connection</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="key">
                    <div class="step-icon">2</div>
                    <div>
                        <div class="step-label">Generate application key</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="migrate">
                    <div class="step-icon">3</div>
                    <div>
                        <div class="step-label">Run database migrations</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="seed">
                    <div class="step-icon">4</div>
                    <div>
                        <div class="step-label">Seed database</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="storage">
                    <div class="step-icon">5</div>
                    <div>
                        <div class="step-label">Link public storage</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="admin">
                    <div class="step-icon">6</div>
                    <div>
                        <div class="step-label">Create platform admin</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="platform">
                    <div class="step-icon">7</div>
                    <div>
                        <div class="step-label">Save platform name</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="optimize">
                    <div class="step-icon">8</div>
                    <div>
                        <div class="step-label">Optimize framework</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
                <div class="step-row" data-step="lock">
                    <div class="step-icon">9</div>
                    <div>
                        <div class="step-label">Lock installer</div>
                        <div class="step-detail" data-detail></div>
                    </div>
                </div>
            </div>

            <div id="result-area"></div>
        </div>
    </section>
</main>

<script>
(function () {
    var TOKEN = @json($token);
    var CSRF  = document.querySelector('meta[name="csrf-token"]').content;
    var PING_URL = @json(route('install.ping'));
    var STATUS_URL = @json(route('install.status'));
    var EXECUTE_URL = @json(route('install.execute'));

    var INITIAL_DELAY_MS = 2500;
    var MAX_RECONNECT_MS = 120000;

    var STEP_KEYS = ['db','key','migrate','seed','storage','admin','platform','optimize','lock'];
    var rows = {};
    STEP_KEYS.forEach(function (k) {
        rows[k] = document.querySelector('[data-step="' + k + '"]');
    });

    var simulationIndex = 0;
    var simulationTimer = null;
    var TIMINGS = [800, 600, 2500, 2000, 600, 600, 400, 400, 300];

    function setActive(index) {
        STEP_KEYS.forEach(function (k, i) {
            var row = rows[k];
            if (i < index) {
                row.className = 'step-row done';
                row.querySelector('.step-icon').innerHTML = '&#10003;';
            } else if (i === index) {
                row.className = 'step-row active';
                row.querySelector('.step-icon').innerHTML = '<div class="spinner"></div>';
            } else {
                row.className = 'step-row';
                row.querySelector('.step-icon').textContent = String(i + 1);
            }
        });
    }

    function advanceSimulation() {
        if (simulationIndex >= STEP_KEYS.length) return;
        setActive(simulationIndex);
        simulationIndex++;
        if (simulationIndex < STEP_KEYS.length) {
            simulationTimer = setTimeout(advanceSimulation, TIMINGS[simulationIndex] || 800);
        }
    }

    function applyServerSteps(steps) {
        if (!Array.isArray(steps)) {
            return;
        }

        if (simulationTimer) clearTimeout(simulationTimer);

        var serverMap = {};
        steps.forEach(function (s) {
            if (s.id) {
                serverMap[s.id] = s;
            }
            if (s.label) {
                serverMap[s.label] = s;
            }
        });

        var LABEL_MAP = {
            'db':       'Test database connection',
            'key':      'Generate application key',
            'migrate':  'Run database migrations',
            'seed':     'Run database seeders',
            'storage':  'Link public storage',
            'admin':    'Create platform admin',
            'platform': 'Save platform name',
            'optimize': 'Optimize framework',
            'lock':     'Lock installer'
        };

        STEP_KEYS.forEach(function (k) {
            var row = rows[k];
            var label = LABEL_MAP[k];
            var server = serverMap[k] || serverMap[label];

            if (server && server.status === 'complete') {
                row.className = 'step-row done';
                row.querySelector('.step-icon').innerHTML = '&#10003;';
            } else if (server && server.status === 'failed') {
                row.className = 'step-row fail';
                row.querySelector('.step-icon').innerHTML = '&#10007;';
                if (server.detail) {
                    row.querySelector('[data-detail]').textContent = server.detail;
                }
            } else if (server && server.status === 'running') {
                row.className = 'step-row active';
                row.querySelector('.step-icon').innerHTML = '<div class="spinner"></div>';
                if (server.detail) {
                    row.querySelector('[data-detail]').textContent = server.detail;
                }
            } else {
                row.className = 'step-row';
                row.querySelector('.step-icon').textContent = String(STEP_KEYS.indexOf(k) + 1);
            }
        });
    }

    function updateSubtitle(message) {
        document.getElementById('page-subtitle').textContent = message;
    }

    function showSuccess(data) {
        data = data && data.result ? data.result : (data || {});

        document.getElementById('page-title').textContent = 'Installation Complete';
        document.getElementById('page-subtitle').textContent = data.message || 'OSDOO is ready to use.';

        var appUrl = data.appUrl || window.location.origin;
        var email  = data.adminEmail || '';
        var name   = data.platformName || 'OSDOO';

        var html = '<div class="success-box">'
            + '<h2>&#10003; ' + escHtml(name) + ' is ready</h2>'
            + '<div class="info-row"><span class="info-label">Admin email</span><span class="info-value">' + escHtml(email) + '</span></div>'
            + '<div class="info-row"><span class="info-label">Homepage</span><span class="info-value"><a href="' + escAttr(appUrl) + '">' + escHtml(appUrl) + '</a></span></div>'
            + '<div class="info-row"><span class="info-label">API Login</span><span class="info-value">POST ' + escHtml(appUrl) + '/api/login</span></div>'
            + '</div>'
            + '<div class="actions">'
            + '<a class="button" href="' + escAttr(appUrl) + '">Open homepage</a>'
            + '</div>';

        var area = document.getElementById('result-area');
        area.innerHTML = html;
        area.style.display = 'block';
    }

    function showFailure(data) {
        data = data || {};

        document.getElementById('page-title').textContent = 'Installation Failed';
        document.getElementById('page-subtitle').textContent = 'An error occurred. You can fix the issue and retry.';

        var msg = data.message || 'Unknown error.';
        var retryUrl = window.location.pathname;
        if (data.retryToken) {
            retryUrl += '?token=' + encodeURIComponent(data.retryToken);
        }

        var html = '<div class="error-box">'
            + '<h2>&#10007; Installation stopped</h2>'
            + '<p>' + escHtml(msg) + '</p>'
            + '</div>'
            + '<div class="actions">'
            + '<a class="button" href="' + escAttr(retryUrl) + '">Retry installation</a>'
            + '<a class="button secondary" href="' + escAttr("{{ route('install.index') }}") + '">Restart wizard</a>'
            + '</div>';

        var area = document.getElementById('result-area');
        area.innerHTML = html;
        area.style.display = 'block';
    }

    function escHtml(s) {
        var d = document.createElement('div');
        d.appendChild(document.createTextNode(s || ''));
        return d.innerHTML;
    }

    function escAttr(s) {
        return escHtml(s).replace(/"/g, '&quot;');
    }

    function sleep(ms) {
        return new Promise(function (resolve) {
            setTimeout(resolve, ms);
        });
    }

    function withToken(url) {
        return url + (url.indexOf('?') === -1 ? '?' : '&') + 'token=' + encodeURIComponent(TOKEN);
    }

    function fetchJson(url, options, timeoutMs) {
        options = options || {};
        timeoutMs = timeoutMs || 15000;

        var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        var timer = null;

        if (controller) {
            options.signal = controller.signal;
            timer = setTimeout(function () {
                controller.abort();
            }, timeoutMs);
        }

        options.headers = Object.assign({
            'Accept': 'application/json',
            'X-Requested-With': 'XMLHttpRequest'
        }, options.headers || {});
        options.credentials = 'same-origin';
        options.cache = 'no-store';

        return fetch(url, options)
            .then(function (response) {
                if (timer) clearTimeout(timer);

                return response.json()
                    .catch(function () { return {}; })
                    .then(function (data) {
                        data._status = response.status;

                        if (!response.ok && response.status !== 202) {
                            var error = new Error(data.message || 'Installer request failed.');
                            error.response = data;
                            throw error;
                        }

                        return data;
                    });
            })
            .catch(function (error) {
                if (timer) clearTimeout(timer);
                throw error;
            });
    }

    function waitForServer() {
        var startedAt = Date.now();
        var attempt = 0;

        updateSubtitle('Preparing installer runtime...');

        function attemptPing() {
            return fetchJson(withToken(PING_URL), { method: 'GET' }, 8000)
                .then(function () { return true; })
                .catch(function () {
                    if (Date.now() - startedAt > MAX_RECONNECT_MS) {
                        throw new Error('The installer could not reconnect automatically. Refresh this page to resume safely.');
                    }

                    updateSubtitle('Server restarted, reconnecting safely...');
                    attempt++;

                    return sleep(Math.min(1000 + (attempt * 750), 5000)).then(attemptPing);
                });
        }

        return attemptPing();
    }

    function executeInstall() {
        updateSubtitle('Resuming installation safely...');

        return fetchJson(EXECUTE_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': CSRF
            },
            body: JSON.stringify({ token: TOKEN })
        }, 180000);
    }

    function pollStatus() {
        var startedAt = Date.now();
        var attempt = 0;

        function poll() {
            return fetchJson(withToken(STATUS_URL), { method: 'GET' }, 12000)
                .then(function (data) {
                    if (data.steps) {
                        applyServerSteps(data.steps);
                    }

                    if (data.installed || data.status === 'complete' || data.success) {
                        showSuccess(data);
                        return;
                    }

                    if (data.status === 'failed') {
                        showFailure(data);
                        return;
                    }

                    if (data.status === 'running') {
                        updateSubtitle('Installation is still running...');
                    } else {
                        updateSubtitle('Resuming installation safely...');
                    }

                    if (Date.now() - startedAt > MAX_RECONNECT_MS) {
                        showFailure({
                            message: 'The installer could not reconnect automatically. Refresh this page to resume safely.',
                            retryToken: TOKEN
                        });
                        return;
                    }

                    attempt++;
                    return sleep(Math.min(2500 + (attempt * 500), 6000)).then(poll);
                })
                .catch(function (error) {
                    if (error.response && error.response.status === 'failed') {
                        showFailure(error.response);
                        return;
                    }

                    if (Date.now() - startedAt > MAX_RECONNECT_MS) {
                        showFailure({
                            message: 'The installer could not reconnect automatically. Refresh this page to resume safely.',
                            retryToken: TOKEN
                        });
                        return;
                    }

                    updateSubtitle('Server restarted, reconnecting safely...');
                    attempt++;

                    return sleep(Math.min(2500 + (attempt * 500), 6000)).then(poll);
                });
        }

        return poll();
    }

    function startInstaller() {
        setActive(0);
        simulationTimer = setTimeout(advanceSimulation, 400);

        return sleep(INITIAL_DELAY_MS)
            .then(waitForServer)
            .then(executeInstall)
            .then(function (data) {
                if (data.steps) {
                    applyServerSteps(data.steps);
                }

                if (data._status === 202 || data.status === 'running') {
                    updateSubtitle('Installation is still running...');
                    return pollStatus();
                }

                if (data.success || data.installed || data.status === 'complete') {
                    showSuccess(data);
                    return;
                }

                if (data.status === 'failed') {
                    showFailure(data);
                    return;
                }

                return pollStatus();
            })
            .catch(function (error) {
                if (error.response && error.response.status === 'failed') {
                    showFailure(error.response);
                    return;
                }

                updateSubtitle('Server restarted, reconnecting safely...');
                return pollStatus();
            });
    }

    startInstaller();
})();
</script>
</body>
</html>
