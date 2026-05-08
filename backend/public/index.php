<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;
use App\Support\InstallerEnvBootstrapper;

define('LARAVEL_START', microtime(true));

// Determine if the application is in maintenance mode...
if (file_exists($maintenance = __DIR__.'/../storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register the Composer autoloader...
require __DIR__.'/../vendor/autoload.php';

if (InstallerEnvBootstrapper::isInstallerRequest($_SERVER['REQUEST_URI'] ?? null)) {
    try {
        (new InstallerEnvBootstrapper(dirname(__DIR__)))->ensureEnvFileExistsWithKey();
    } catch (Throwable $exception) {
        http_response_code(500);
        $message = htmlspecialchars($exception->getMessage(), ENT_QUOTES, 'UTF-8');

        echo <<<HTML
<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>OSDOO Installer Setup Error</title>
    <style>
        body { margin: 0; font-family: Arial, sans-serif; background: #f8fafc; color: #111827; }
        main { max-width: 720px; margin: 10vh auto; padding: 32px; background: #fff; border: 1px solid #e5e7eb; border-radius: 8px; }
        h1 { margin-top: 0; font-size: 28px; }
        p { line-height: 1.6; }
        code { background: #f3f4f6; padding: 2px 6px; border-radius: 4px; }
    </style>
</head>
<body>
    <main>
        <h1>Installer setup needs attention</h1>
        <p>{$message}</p>
        <p>Fix the file permission or upload issue, then refresh <code>/install</code>.</p>
    </main>
</body>
</html>
HTML;
        exit;
    }
}

// Bootstrap Laravel and handle the request...
/** @var Application $app */
$app = require_once __DIR__.'/../bootstrap/app.php';

$app->handleRequest(Request::capture());
