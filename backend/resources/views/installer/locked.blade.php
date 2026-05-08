@extends('installer.layout')

@section('title', 'OSDOO is already installed')

@section('subtitle')
    The installer is disabled because storage/app/installed.lock exists.
@endsection

@section('content')
    <p>
        This protects your live platform from accidental reinstallation. If you are preparing a genuinely fresh install,
        remove <strong>storage/app/installed.lock</strong> only after backing up or replacing the current database and files.
    </p>

    <div class="actions">
        <a class="button" href="{{ url('/') }}">Return to OSDOO</a>
    </div>
@endsection
