@extends('installer.layout')

@section('title', 'Create Platform Admin')

@section('subtitle')
    Step 3 creates or updates the first platform admin and stores the public platform name.
@endsection

@section('steps')
    <span class="step">1 Requirements</span>
    <span class="step">2 Environment</span>
    <span class="step active">3 Admin</span>
    <span class="step">4 Install</span>
@endsection

@section('content')
    <form method="POST" action="{{ route('install.admin.save') }}">
        @csrf

        <div class="field">
            <label for="platform_name">Platform name</label>
            <input id="platform_name" name="platform_name" type="text" required value="{{ old('platform_name', $admin['platform_name'] ?? 'OSDOO') }}">
            @error('platform_name')
                <div class="error">{{ $message }}</div>
            @enderror
        </div>

        <div class="field">
            <label for="admin_name">Admin name</label>
            <input id="admin_name" name="admin_name" type="text" required value="{{ old('admin_name', $admin['admin_name'] ?? '') }}">
            @error('admin_name')
                <div class="error">{{ $message }}</div>
            @enderror
        </div>

        <div class="field">
            <label for="admin_email">Admin email</label>
            <input id="admin_email" name="admin_email" type="email" required value="{{ old('admin_email', $admin['admin_email'] ?? '') }}">
            @error('admin_email')
                <div class="error">{{ $message }}</div>
            @enderror
        </div>

        <div class="field">
            <label for="admin_password">Admin password</label>
            <input id="admin_password" name="admin_password" type="password" required minlength="8" autocomplete="new-password" value="">
            <p class="muted">Use at least 8 characters. This password is never displayed after submit.</p>
            @error('admin_password')
                <div class="error">{{ $message }}</div>
            @enderror
        </div>

        <div class="actions">
            <a class="button secondary" href="{{ route('install.environment') }}">Back</a>
            <button type="submit">Review install</button>
        </div>
    </form>
@endsection
