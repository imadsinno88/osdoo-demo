<?php

use App\Http\Controllers\InstallerController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

Route::prefix('install')->name('install.')->group(function () {
    Route::get('/', [InstallerController::class, 'index'])->name('index');
    Route::post('/requirements', [InstallerController::class, 'acceptRequirements'])->name('requirements');
    Route::get('/environment', [InstallerController::class, 'environment'])->name('environment');
    Route::post('/environment', [InstallerController::class, 'saveEnvironment'])->name('environment.save');
    Route::get('/admin', [InstallerController::class, 'admin'])->name('admin');
    Route::post('/admin', [InstallerController::class, 'saveAdmin'])->name('admin.save');
    Route::get('/install', [InstallerController::class, 'install'])->name('install');
    Route::post('/install', [InstallerController::class, 'prepareAndRedirect'])->name('prepare');
    Route::get('/run', [InstallerController::class, 'run'])->name('run');
    Route::get('/ping', [InstallerController::class, 'ping'])->name('ping');
    Route::get('/status', [InstallerController::class, 'status'])->name('status');
    Route::post('/execute', [InstallerController::class, 'execute'])->name('execute');
});
