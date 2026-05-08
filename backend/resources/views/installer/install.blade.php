@extends('installer.layout')

@section('title', 'Install OSDOO')

@section('subtitle')
    Step 4 runs Laravel setup commands through Artisan, then locks the installer.
@endsection

@section('steps')
    <span class="step">1 Requirements</span>
    <span class="step">2 Environment</span>
    <span class="step">3 Admin</span>
    <span class="step active">4 Install</span>
@endsection

@section('content')
    <h2>Review</h2>

    <div class="grid">
        <div class="summary-row">
            <span class="badge ok">URL</span>
            <div>
                <strong>{{ $environment['APP_URL'] }}</strong>
                <div class="muted">Application URL</div>
            </div>
        </div>

        <div class="summary-row">
            <span class="badge ok">DB</span>
            <div>
                <strong>{{ $environment['DB_DATABASE'] }} on {{ $environment['DB_HOST'] }}:{{ $environment['DB_PORT'] }}</strong>
                <div class="muted">Database user: {{ $environment['DB_USERNAME'] }}. Password hidden.</div>
            </div>
        </div>

        <div class="summary-row">
            <span class="badge ok">Admin</span>
            <div>
                <strong>{{ $admin['admin_name'] }} ({{ $admin['admin_email'] }})</strong>
                <div class="muted">Platform: {{ $admin['platform_name'] }}. Password hidden.</div>
            </div>
        </div>
    </div>

    <form method="POST" action="{{ route('install.prepare') }}" id="installForm">
        @csrf
        <div class="actions">
            <a class="button secondary" href="{{ route('install.admin') }}">Back</a>
            <button type="submit" id="installBtn">Run installer</button>
        </div>
    </form>

    <script>
        document.getElementById('installForm').addEventListener('submit', function () {
            var btn = document.getElementById('installBtn');
            btn.disabled = true;
            btn.textContent = 'Installing…';
        });
    </script>
@endsection
