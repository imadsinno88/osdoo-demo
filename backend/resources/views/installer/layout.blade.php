<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>OSDOO Installer</title>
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

        * {
            box-sizing: border-box;
        }

        body {
            margin: 0;
            min-height: 100vh;
            background:
                radial-gradient(circle at top left, rgba(15, 118, 110, 0.18), transparent 34rem),
                linear-gradient(135deg, #f7efe1 0%, var(--bg) 45%, #e8f1ea 100%);
            color: var(--ink);
            font-family: Georgia, "Times New Roman", serif;
        }

        main {
            width: min(920px, calc(100% - 32px));
            margin: 0 auto;
            padding: 56px 0;
        }

        .card {
            background: rgba(255, 250, 240, 0.94);
            border: 1px solid var(--line);
            border-radius: 24px;
            box-shadow: 0 26px 80px rgba(45, 38, 24, 0.14);
            overflow: hidden;
        }

        .header {
            padding: 34px;
            border-bottom: 1px solid var(--line);
        }

        .content {
            padding: 34px;
        }

        .eyebrow {
            margin: 0 0 10px;
            color: var(--accent);
            font: 700 12px/1.2 Verdana, sans-serif;
            letter-spacing: 0.16em;
            text-transform: uppercase;
        }

        h1 {
            margin: 0;
            font-size: clamp(32px, 6vw, 56px);
            line-height: 0.95;
        }

        h2 {
            margin: 0 0 18px;
            font-size: 28px;
        }

        p {
            color: var(--muted);
            font-size: 17px;
            line-height: 1.65;
        }

        a {
            color: var(--accent);
        }

        .steps {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 24px;
        }

        .step {
            border: 1px solid var(--line);
            border-radius: 999px;
            padding: 8px 13px;
            color: var(--muted);
            font: 700 12px/1 Verdana, sans-serif;
            text-transform: uppercase;
        }

        .step.active {
            background: var(--accent);
            border-color: var(--accent);
            color: #fff;
        }

        .grid {
            display: grid;
            gap: 16px;
        }

        .check,
        .summary-row,
        .run-step {
            display: flex;
            gap: 14px;
            align-items: flex-start;
            border: 1px solid var(--line);
            border-radius: 16px;
            padding: 16px;
            background: #fffdf7;
        }

        .badge {
            flex: 0 0 auto;
            min-width: 74px;
            border-radius: 999px;
            padding: 7px 10px;
            text-align: center;
            font: 700 12px/1 Verdana, sans-serif;
            text-transform: uppercase;
        }

        .badge.ok {
            background: #dff4e7;
            color: var(--ok);
        }

        .badge.fail {
            background: #ffe2df;
            color: var(--danger);
        }

        label {
            display: block;
            margin-bottom: 8px;
            font: 700 13px/1.2 Verdana, sans-serif;
            letter-spacing: 0.04em;
            text-transform: uppercase;
        }

        input {
            width: 100%;
            border: 1px solid var(--line);
            border-radius: 14px;
            padding: 13px 14px;
            background: #fffdf7;
            color: var(--ink);
            font: 16px/1.4 Verdana, sans-serif;
        }

        .field {
            margin-bottom: 18px;
        }

        .field-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 18px;
        }

        .error {
            color: var(--danger);
            font: 700 13px/1.45 Verdana, sans-serif;
            margin-top: 7px;
        }

        .alert {
            border-radius: 16px;
            padding: 16px;
            margin-bottom: 20px;
            background: #fff3f1;
            color: var(--danger);
            border: 1px solid #ffc9c2;
        }

        .actions {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
            margin-top: 26px;
        }

        button,
        .button {
            border: 0;
            border-radius: 999px;
            padding: 13px 20px;
            background: var(--accent);
            color: #fff;
            cursor: pointer;
            display: inline-flex;
            font: 700 14px/1 Verdana, sans-serif;
            text-decoration: none;
        }

        button[disabled] {
            cursor: not-allowed;
            opacity: 0.48;
        }

        .button.secondary {
            background: #ebe2d1;
            color: var(--ink);
        }

        .muted {
            color: var(--muted);
        }

        @media (max-width: 720px) {
            main {
                padding: 24px 0;
            }

            .header,
            .content {
                padding: 24px;
            }

            .field-grid {
                grid-template-columns: 1fr;
            }
        }
    </style>
</head>
<body>
<main>
    <section class="card">
        <div class="header">
            <p class="eyebrow">OSDOO Web Installer</p>
            <h1>@yield('title', 'Install OSDOO')</h1>
            @hasSection('subtitle')
                <p>@yield('subtitle')</p>
            @endif
            @hasSection('steps')
                <div class="steps">
                    @yield('steps')
                </div>
            @endif
        </div>

        <div class="content">
            @if ($errors->any())
                <div class="alert">
                    {{ $errors->first() }}
                </div>
            @endif

            @yield('content')
        </div>
    </section>
</main>
</body>
</html>
