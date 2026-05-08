@extends('installer.layout')

@section('title', 'Check Requirements')

@section('subtitle')
    Step 1 checks that this hosting account can run OSDOO before anything is written.
@endsection

@section('steps')
    <span class="step active">1 Requirements</span>
    <span class="step">2 Environment</span>
    <span class="step">3 Admin</span>
    <span class="step">4 Install</span>
@endsection

@section('content')
    <div class="grid">
        @foreach ($checks as $check)
            <div class="check">
                <span class="badge {{ $check['ok'] ? 'ok' : 'fail' }}">{{ $check['ok'] ? 'Pass' : 'Fail' }}</span>
                <div>
                    <strong>{{ $check['label'] }}</strong>
                    <div class="muted">{{ $check['detail'] }}</div>
                </div>
            </div>
        @endforeach
    </div>

    <form method="POST" action="{{ route('install.requirements') }}">
        @csrf
        <div class="actions">
            <button type="submit" @disabled(!$canContinue)>Continue to environment</button>
        </div>
    </form>
@endsection
