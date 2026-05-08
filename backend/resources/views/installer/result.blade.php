@extends('installer.layout')

@section('title', $success ? 'Installation Complete' : 'Installation Stopped')

@section('subtitle')
    {{ $message }}
@endsection

@section('content')
    @if (count($steps) > 0)
        <div class="grid">
            @foreach ($steps as $step)
                <div class="run-step">
                    <span class="badge {{ $step['status'] === 'complete' ? 'ok' : 'fail' }}">
                        {{ $step['status'] }}
                    </span>
                    <div>
                        <strong>{{ $step['label'] }}</strong>
                        @if (!empty($step['detail']))
                            <div class="muted">{{ $step['detail'] }}</div>
                        @endif
                    </div>
                </div>
            @endforeach
        </div>
    @endif

    <div class="actions">
        @if ($success)
            <a class="button" href="{{ $appUrl ?? url('/') }}">Open OSDOO</a>
        @else
            <a class="button secondary" href="{{ route('install.index') }}">Restart installer</a>
        @endif
    </div>
@endsection
