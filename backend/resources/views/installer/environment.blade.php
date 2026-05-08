@extends('installer.layout')

@section('title', 'Configure Environment')

@section('subtitle')
    Step 2 writes only the safe keys OSDOO needs to connect to your site URL and database.
@endsection

@section('steps')
    <span class="step">1 Requirements</span>
    <span class="step active">2 Environment</span>
    <span class="step">3 Admin</span>
    <span class="step">4 Install</span>
@endsection

@section('content')
    <form method="POST" action="{{ route('install.environment.save') }}">
        @csrf

        <div class="field">
            <label for="APP_URL">APP_URL</label>
            <input id="APP_URL" name="APP_URL" type="text" required value="{{ old('APP_URL', $environment['APP_URL'] ?? $defaultUrl ?? config('app.url')) }}" placeholder="https://example.com">
            <p class="muted">Auto-detected from current request. Change only if your production domain differs.</p>
            @error('APP_URL')
                <div class="error">{{ $message }}</div>
            @enderror
        </div>

        <div class="field-grid">
            <div class="field">
                <label for="DB_HOST">DB_HOST</label>
                <input id="DB_HOST" name="DB_HOST" type="text" required value="{{ old('DB_HOST', $environment['DB_HOST'] ?? '127.0.0.1') }}">
                @error('DB_HOST')
                    <div class="error">{{ $message }}</div>
                @enderror
            </div>

            <div class="field">
                <label for="DB_PORT">DB_PORT</label>
                <input id="DB_PORT" name="DB_PORT" type="number" min="1" max="65535" required value="{{ old('DB_PORT', $environment['DB_PORT'] ?? '3306') }}">
                @error('DB_PORT')
                    <div class="error">{{ $message }}</div>
                @enderror
            </div>
        </div>

        <div class="field">
            <label for="DB_DATABASE">DB_DATABASE</label>
            <input id="DB_DATABASE" name="DB_DATABASE" type="text" required value="{{ old('DB_DATABASE', $environment['DB_DATABASE'] ?? '') }}">
            @error('DB_DATABASE')
                <div class="error">{{ $message }}</div>
            @enderror
        </div>

        <div class="field-grid">
            <div class="field">
                <label for="DB_USERNAME">DB_USERNAME</label>
                <input id="DB_USERNAME" name="DB_USERNAME" type="text" required value="{{ old('DB_USERNAME', $environment['DB_USERNAME'] ?? '') }}">
                @error('DB_USERNAME')
                    <div class="error">{{ $message }}</div>
                @enderror
            </div>

            <div class="field">
                <label for="DB_PASSWORD">DB_PASSWORD</label>
                <input id="DB_PASSWORD" name="DB_PASSWORD" type="password" autocomplete="new-password" value="">
                <p class="muted">For safety, the database password is never displayed after submit.</p>
                @error('DB_PASSWORD')
                    <div class="error">{{ $message }}</div>
                @enderror
            </div>
        </div>

        <div class="actions">
            <a class="button secondary" href="{{ route('install.index') }}">Back</a>
            <button type="submit">Continue to admin</button>
        </div>
    </form>
@endsection
