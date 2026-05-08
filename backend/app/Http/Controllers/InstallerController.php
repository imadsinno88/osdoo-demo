<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Models\User;
use App\Support\InstallerEnvWriter;
use App\Support\InstallerState;
use Illuminate\Contracts\View\View;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use RuntimeException;
use Throwable;

class InstallerController extends Controller
{
    private const INSTALL_STEP_LABELS = [
        'db' => 'Test database connection',
        'key' => 'Generate application key',
        'migrate' => 'Run database migrations',
        'seed' => 'Run database seeders',
        'storage' => 'Link public storage',
        'admin' => 'Create platform admin',
        'platform' => 'Save platform name',
        'optimize' => 'Optimize framework',
        'lock' => 'Lock installer',
    ];

    private const REQUIRED_EXTENSIONS = [
        'ctype',
        'curl',
        'dom',
        'fileinfo',
        'filter',
        'json',
        'mbstring',
        'openssl',
        'pdo',
        'pdo_mysql',
        'session',
        'tokenizer',
        'xml',
    ];

    // ─── Step 1: Requirements ─────────────────────────────────────────

    public function index(Request $request): View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        $checks = $this->requirements();

        return view('installer.requirements', [
            'checks' => $checks,
            'canContinue' => $this->checksArePassing($checks),
        ]);
    }

    public function acceptRequirements(Request $request): RedirectResponse|View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        $checks = $this->requirements();

        if (! $this->checksArePassing($checks)) {
            return redirect()
                ->route('install.index')
                ->withErrors(['requirements' => 'Please resolve the failed requirements before continuing.']);
        }

        $this->state()->put('requirements_passed', true);
        $request->session()->put('installer.requirements_passed', true);

        return redirect()->route('install.environment');
    }

    // ─── Step 2: Environment ──────────────────────────────────────────

    public function environment(Request $request): RedirectResponse|View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        if (! $this->requirementsWereAccepted($request)) {
            return redirect()->route('install.index');
        }

        $saved = $this->state()->get('environment', []);
        $defaultUrl = $this->detectAppUrl($request);

        return view('installer.environment', [
            'environment' => $saved,
            'defaultUrl' => $defaultUrl,
        ]);
    }

    public function saveEnvironment(Request $request, InstallerEnvWriter $envWriter): RedirectResponse|View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        if (! $this->requirementsWereAccepted($request)) {
            return redirect()->route('install.index');
        }

        $validator = Validator::make($request->all(), [
            'APP_URL' => ['required', 'url:http,https', 'max:255'],
            'DB_HOST' => ['required', 'string', 'max:255'],
            'DB_PORT' => ['required', 'integer', 'between:1,65535'],
            'DB_DATABASE' => ['required', 'string', 'max:128'],
            'DB_USERNAME' => ['required', 'string', 'max:255'],
            'DB_PASSWORD' => ['nullable', 'string', 'max:1024'],
        ]);

        if ($validator->fails()) {
            return redirect()
                ->route('install.environment')
                ->withErrors($validator)
                ->withInput($request->except('DB_PASSWORD'));
        }

        try {
            $envWriter->ensureEnvFileExists();
            $envWriter->writeInstallerRuntimeDefaults();
        } catch (Throwable $exception) {
            return redirect()
                ->route('install.environment')
                ->withErrors(['environment' => $exception->getMessage()])
                ->withInput($request->except('DB_PASSWORD'));
        }

        $validated = $validator->validated();

        $this->state()->merge([
            'environment' => $validated,
        ]);

        $request->session()->put('installer.environment', $validated);

        return redirect()->route('install.admin');
    }

    // ─── Step 3: Admin ────────────────────────────────────────────────

    public function admin(Request $request): RedirectResponse|View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        if (! $this->hasEnvironment($request)) {
            return redirect()->route('install.environment');
        }

        $saved = $this->state()->get('admin', []);

        return view('installer.admin', [
            'admin' => $saved,
        ]);
    }

    public function saveAdmin(Request $request): RedirectResponse|View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        if (! $this->hasEnvironment($request)) {
            return redirect()->route('install.environment');
        }

        $validator = Validator::make($request->all(), [
            'platform_name' => ['required', 'string', 'max:255'],
            'admin_name' => ['required', 'string', 'max:255'],
            'admin_email' => ['required', 'email:rfc', 'max:255'],
            'admin_password' => ['required', 'string', 'min:8', 'max:255'],
        ]);

        if ($validator->fails()) {
            return redirect()
                ->route('install.admin')
                ->withErrors($validator)
                ->withInput($request->except('admin_password'));
        }

        $validated = $validator->validated();

        $this->state()->merge([
            'admin' => $validated,
        ]);

        $request->session()->put('installer.admin', $validated);

        return redirect()->route('install.install');
    }

    // ─── Step 4: Review ───────────────────────────────────────────────

    public function install(Request $request): RedirectResponse|View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        if (! $this->hasAdmin($request)) {
            return redirect()->route('install.admin');
        }

        $state = $this->state();
        $environment = $state->get('environment') ?? $request->session()->get('installer.environment');
        $admin = $state->get('admin') ?? $request->session()->get('installer.admin');

        $safeAdmin = $admin;
        unset($safeAdmin['admin_password']);

        return view('installer.install', [
            'environment' => $environment,
            'admin' => $safeAdmin,
        ]);
    }

    // ─── Phase A: write .env then redirect ────────────────────────────

    public function prepareAndRedirect(Request $request, InstallerEnvWriter $envWriter): RedirectResponse|View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        if (! $this->hasAdmin($request)) {
            return redirect()->route('install.admin');
        }

        $state = $this->state();
        $environment = $state->get('environment') ?? $request->session()->get('installer.environment');
        $admin = $state->get('admin') ?? $request->session()->get('installer.admin');

        if (! is_array($environment) || ! is_array($admin)) {
            return redirect()->route('install.environment');
        }

        $state->put('install_token', bin2hex(random_bytes(16)));

        try {
            $envWriter->ensureEnvFileExists();

            $envWriter->write([
                'APP_NAME' => $admin['platform_name'],
                'APP_URL' => rtrim($environment['APP_URL'], '/'),
                'DB_CONNECTION' => 'mysql',
                'DB_HOST' => $environment['DB_HOST'],
                'DB_PORT' => (string) $environment['DB_PORT'],
                'DB_DATABASE' => $environment['DB_DATABASE'],
                'DB_USERNAME' => $environment['DB_USERNAME'],
                'DB_PASSWORD' => $environment['DB_PASSWORD'] ?? '',
                'FILESYSTEM_DISK' => 'public',
                'SESSION_DRIVER' => 'file',
                'CACHE_STORE' => 'file',
                'QUEUE_CONNECTION' => 'sync',
                'LOG_CHANNEL' => 'stack',
            ]);
        } catch (Throwable $exception) {
            return redirect()
                ->route('install.install')
                ->withErrors(['install' => 'Failed to write environment: ' . $exception->getMessage()]);
        }

        return redirect()->route('install.run', [
            'token' => $state->get('install_token'),
        ]);
    }

    // ─── Phase B: progress page ───────────────────────────────────────

    public function run(Request $request): View
    {
        if ($this->isInstalled()) {
            return $this->lockedView();
        }

        $state = $this->state();
        $expectedToken = $state->get('install_token');

        if (! $expectedToken || $request->query('token') !== $expectedToken) {
            return view('installer.result', [
                'success' => false,
                'steps' => [],
                'message' => 'Invalid or expired install token. Please go back and retry.',
                'adminEmail' => null,
                'appUrl' => url('/'),
            ]);
        }

        return view('installer.progress', [
            'token' => $expectedToken,
        ]);
    }

    public function ping(Request $request): JsonResponse
    {
        if ($this->isInstalled()) {
            return response()->json([
                'ready' => true,
                'installed' => true,
                'status' => 'complete',
            ]);
        }

        $state = $this->state();
        $expectedToken = $state->get('install_token');

        if (! $expectedToken || $request->query('token') !== $expectedToken) {
            return response()->json([
                'ready' => false,
                'installed' => false,
                'status' => 'invalid',
                'message' => 'Invalid or expired install token.',
            ], 403);
        }

        return response()->json([
            'ready' => true,
            'installed' => false,
            'status' => $state->get('install_status', 'idle'),
            'locked' => $state->isInstallLocked(),
        ]);
    }

    public function status(Request $request): JsonResponse
    {
        $state = $this->state();

        if ($this->isInstalled()) {
            $result = $state->get('result');

            if (! is_array($result)) {
                $result = [
                    'message' => 'OSDOO installed successfully.',
                    'appUrl' => url('/'),
                ];
            }

            return response()->json([
                'success' => true,
                'installed' => true,
                'status' => 'complete',
                'steps' => $this->installerStepsForResponse($state),
                'result' => $result,
                'message' => $result['message'] ?? 'OSDOO installed successfully.',
            ]);
        }

        $expectedToken = $state->get('install_token');

        if (! $expectedToken || $request->query('token') !== $expectedToken) {
            return response()->json([
                'success' => false,
                'installed' => false,
                'status' => 'invalid',
                'steps' => [],
                'message' => 'Invalid or expired install token.',
            ], 403);
        }

        return response()->json([
            'success' => $state->get('install_status', 'idle') === 'complete',
            'installed' => false,
            'status' => $state->get('install_status', 'idle'),
            'steps' => $this->installerStepsForResponse($state),
            'result' => $state->get('result'),
            'message' => $state->get('install_message'),
            'locked' => $state->isInstallLocked(),
            'retryToken' => $state->get('install_token'),
        ]);
    }

    public function execute(Request $request): JsonResponse
    {
        $state = $this->state();

        if ($this->isInstalled()) {
            $result = $state->get('result');

            if (! is_array($result)) {
                $result = [
                    'message' => 'OSDOO installed successfully.',
                    'appUrl' => url('/'),
                    'platformName' => 'OSDOO',
                ];
            }

            return response()->json([
                'success' => true,
                'installed' => true,
                'status' => 'complete',
                'steps' => $this->installerStepsForResponse($state),
                'message' => $result['message'] ?? 'OSDOO installed successfully.',
                'adminEmail' => $result['adminEmail'] ?? null,
                'appUrl' => $result['appUrl'] ?? url('/'),
                'platformName' => $result['platformName'] ?? 'OSDOO',
            ]);
        }

        $expectedToken = $state->get('install_token');

        if (! $expectedToken || $request->input('token') !== $expectedToken) {
            return response()->json([
                'success' => false,
                'steps' => [],
                'message' => 'Invalid or expired install token.',
            ], 403);
        }

        if ($state->get('install_status') === 'running' && $state->isInstallLocked()) {
            return response()->json([
                'success' => false,
                'installed' => false,
                'status' => 'running',
                'steps' => $this->installerStepsForResponse($state),
                'message' => 'Installation is still running.',
            ], 202);
        }

        if (! $state->acquireInstallLock()) {
            return response()->json([
                'success' => false,
                'installed' => false,
                'status' => 'running',
                'steps' => $this->installerStepsForResponse($state),
                'message' => 'Installation is already running. Please wait.',
            ], 202);
        }

        $environment = $state->get('environment');
        $admin = $state->get('admin');

        if (! is_array($environment) || ! is_array($admin)) {
            $state->releaseInstallLock();
            $state->merge([
                'install_status' => 'failed',
                'install_message' => 'Installer state is missing. Please restart the installer.',
                'failed_at' => now()->toIso8601String(),
            ]);

            return response()->json([
                'success' => false,
                'steps' => [],
                'message' => 'Installer state is missing. Please restart the installer.',
            ], 422);
        }

        $steps = [];

        try {
            $state->merge([
                'install_status' => 'running',
                'install_message' => 'Installation is running.',
                'started_at' => $state->get('started_at', now()->toIso8601String()),
                'updated_at' => now()->toIso8601String(),
                'result' => null,
            ]);

            $this->configureDatabase($environment);

            $this->runInstallStep($state, $steps, 'db', self::INSTALL_STEP_LABELS['db'], function (): void {
                DB::connection('mysql')->getPdo();
                DB::connection('mysql')->select('select 1');
            });

            $this->runInstallStep($state, $steps, 'key', self::INSTALL_STEP_LABELS['key'], function (): void {
                if ($this->appKeyIsMissing()) {
                    $this->runArtisan('key:generate', ['--force' => true]);
                }
            });

            $this->runInstallStep($state, $steps, 'migrate', self::INSTALL_STEP_LABELS['migrate'], function (): void {
                $this->runArtisan('migrate', ['--force' => true]);
            });

            $this->runInstallStep($state, $steps, 'seed', self::INSTALL_STEP_LABELS['seed'], function (): void {
                $this->runArtisan('db:seed', ['--force' => true]);
            });

            $this->runInstallStep($state, $steps, 'storage', self::INSTALL_STEP_LABELS['storage'], function (): void {
                $this->linkStorageSafely();
            });

            $this->runInstallStep($state, $steps, 'admin', self::INSTALL_STEP_LABELS['admin'], function () use ($admin): void {
                $this->createOrUpdateAdmin($admin);
            });

            $this->runInstallStep($state, $steps, 'platform', self::INSTALL_STEP_LABELS['platform'], function () use ($admin): void {
                PlatformSetting::current()->update([
                    'platform_name' => $admin['platform_name'],
                ]);
            });

            $this->runInstallStep($state, $steps, 'optimize', self::INSTALL_STEP_LABELS['optimize'], function (): void {
                $this->runArtisan('optimize:clear');
            });

            $this->runInstallStep($state, $steps, 'lock', self::INSTALL_STEP_LABELS['lock'], function (): void {
                File::ensureDirectoryExists(storage_path('app'));
                File::put($this->lockPath(), 'Installed at ' . now()->toIso8601String() . PHP_EOL);
            });

            $request->session()->forget('installer');

            $result = [
                'message' => 'OSDOO installed successfully.',
                'adminEmail' => $admin['admin_email'],
                'appUrl' => rtrim($environment['APP_URL'], '/'),
                'platformName' => $admin['platform_name'],
            ];

            $state->merge([
                'install_status' => 'complete',
                'install_message' => $result['message'],
                'completed_at' => now()->toIso8601String(),
                'result' => $result,
            ]);
            $state->forget('admin.admin_password');
            $state->forget('environment.DB_PASSWORD');
            $state->forget('install_token');
            $state->releaseInstallLock();

            $this->logInstall('Installation completed successfully.');

            return response()->json([
                'success' => true,
                'installed' => true,
                'status' => 'complete',
                'steps' => $this->installerStepsForResponse($state),
                'message' => $result['message'],
                'adminEmail' => $result['adminEmail'],
                'appUrl' => $result['appUrl'],
                'platformName' => $result['platformName'],
            ]);
        } catch (Throwable $exception) {
            $state->releaseInstallLock();
            $retryToken = bin2hex(random_bytes(16));
            $state->merge([
                'install_status' => 'failed',
                'install_message' => 'Installation failed.',
                'failed_at' => now()->toIso8601String(),
                'install_token' => $retryToken,
            ]);

            $safeMessage = config('app.debug')
                ? $exception->getMessage()
                : 'Installation failed at one of the steps. Check storage/logs/install.log for details.';

            $this->logInstall(
                'Installation FAILED: ' . $exception->getMessage(),
                ['trace' => $exception->getTraceAsString()]
            );

            return response()->json([
                'success' => false,
                'installed' => false,
                'status' => 'failed',
                'steps' => $this->installerStepsForResponse($state),
                'message' => $safeMessage,
                'retryToken' => $retryToken,
            ], 500);
        }
    }

    // ─── Requirements helpers ─────────────────────────────────────────

    /**
     * @return array<int, array{label: string, ok: bool, detail: string}>
     */
    private function requirements(): array
    {
        $checks = [
            [
                'label' => 'PHP version >= 8.2',
                'ok' => version_compare(PHP_VERSION, '8.2.0', '>='),
                'detail' => 'Current PHP version: ' . PHP_VERSION,
            ],
        ];

        foreach (self::REQUIRED_EXTENSIONS as $extension) {
            $checks[] = [
                'label' => 'PHP extension: ' . $extension,
                'ok' => extension_loaded($extension),
                'detail' => extension_loaded($extension) ? 'Loaded' : 'Missing',
            ];
        }

        $checks[] = [
            'label' => 'storage directory writable',
            'ok' => is_dir(storage_path()) && is_writable(storage_path()) && is_writable(storage_path('app')),
            'detail' => storage_path(),
        ];

        $checks[] = [
            'label' => 'bootstrap/cache directory writable',
            'ok' => is_dir(base_path('bootstrap/cache')) && is_writable(base_path('bootstrap/cache')),
            'detail' => base_path('bootstrap/cache'),
        ];

        $checks[] = [
            'label' => '.env.example exists',
            'ok' => is_file(base_path('.env.example')),
            'detail' => base_path('.env.example'),
        ];

        $publicStorage = public_path('storage');
        $publicStorageReady = file_exists($publicStorage) && (is_dir($publicStorage) || is_link($publicStorage)) && is_readable($publicStorage);
        $fallbackReady = is_dir(public_path()) && is_writable(public_path());

        $checks[] = [
            'label' => 'public/storage link or fallback media support',
            'ok' => $publicStorageReady || $fallbackReady,
            'detail' => $publicStorageReady
                ? 'public/storage is available.'
                : 'public/storage is not linked yet; installer can create a fallback directory if public/ is writable.',
        ];

        return $checks;
    }

    /**
     * @param array<int, array{ok: bool}> $checks
     */
    private function checksArePassing(array $checks): bool
    {
        foreach ($checks as $check) {
            if (! $check['ok']) {
                return false;
            }
        }

        return true;
    }

    // ─── State guards ─────────────────────────────────────────────────

    private function requirementsWereAccepted(Request $request): bool
    {
        $fromSession = (bool) $request->session()->get('installer.requirements_passed');
        $fromState = (bool) $this->state()->get('requirements_passed');

        return ($fromSession || $fromState) && $this->checksArePassing($this->requirements());
    }

    private function hasEnvironment(Request $request): bool
    {
        $hasSession = is_array($request->session()->get('installer.environment'));
        $hasState = is_array($this->state()->get('environment'));

        return $this->requirementsWereAccepted($request) && ($hasSession || $hasState);
    }

    private function hasAdmin(Request $request): bool
    {
        $hasSession = is_array($request->session()->get('installer.admin'));
        $hasState = is_array($this->state()->get('admin'));

        return $this->hasEnvironment($request) && ($hasSession || $hasState);
    }

    // ─── Database ─────────────────────────────────────────────────────

    private function configureDatabase(array $environment): void
    {
        config([
            'database.default' => 'mysql',
            'database.connections.mysql.host' => $environment['DB_HOST'],
            'database.connections.mysql.port' => (int) $environment['DB_PORT'],
            'database.connections.mysql.database' => $environment['DB_DATABASE'],
            'database.connections.mysql.username' => $environment['DB_USERNAME'],
            'database.connections.mysql.password' => $environment['DB_PASSWORD'] ?? '',
        ]);

        DB::purge('mysql');
        DB::reconnect('mysql');
    }

    // ─── Step runner ──────────────────────────────────────────────────

    /**
     * @param array<int, array<string, mixed>> $steps
     */
    private function runInstallStep(
        InstallerState $state,
        array &$steps,
        string $id,
        string $label,
        callable $callback
    ): void {
        $existing = $state->get('steps.' . $id);

        if (is_array($existing) && ($existing['status'] ?? null) === 'complete') {
            $steps[] = $existing;
            return;
        }

        $step = [
            'id' => $id,
            'label' => $label,
            'status' => 'running',
        ];

        $state->putStep($id, $step);
        $state->refreshInstallLock();

        try {
            $callback();

            $step['status'] = 'complete';
            unset($step['detail']);

            $state->putStep($id, $step);
            $state->refreshInstallLock();
            $steps[] = $step;
        } catch (Throwable $exception) {
            $step['status'] = 'failed';
            $step['detail'] = config('app.debug')
                ? $exception->getMessage()
                : 'This step failed. See storage/logs/install.log.';

            $state->putStep($id, $step);
            $state->refreshInstallLock();

            throw $exception;
        }
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function installerStepsForResponse(InstallerState $state): array
    {
        $storedSteps = $state->steps();
        $steps = [];

        foreach (array_keys(self::INSTALL_STEP_LABELS) as $id) {
            if (isset($storedSteps[$id]) && is_array($storedSteps[$id])) {
                $steps[] = $storedSteps[$id];
            }
        }

        return $steps;
    }

    /**
     * @param array<string, mixed> $parameters
     */
    private function runArtisan(string $command, array $parameters = []): void
    {
        $exitCode = Artisan::call($command, $parameters);

        if ($exitCode !== 0) {
            $output = trim(Artisan::output());

            throw new RuntimeException($output !== '' ? $output : 'Artisan command failed: ' . $command);
        }
    }

    private function linkStorageSafely(): void
    {
        $publicStorage = public_path('storage');

        if (file_exists($publicStorage)) {
            return;
        }

        try {
            $this->runArtisan('storage:link');
        } catch (Throwable) {
            if (! is_writable(public_path())) {
                File::ensureDirectoryExists($publicStorage);

                return;
            }

            File::ensureDirectoryExists($publicStorage);
        }
    }

    // ─── Admin user ───────────────────────────────────────────────────

    /**
     * @param array{admin_name: string, admin_email: string, admin_password: string} $admin
     */
    private function createOrUpdateAdmin(array $admin): void
    {
        $payload = [
            'name' => $admin['admin_name'],
            'email' => $admin['admin_email'],
            'password' => Hash::make($admin['admin_password']),
        ];

        if (Schema::hasColumn('users', 'role')) {
            $payload['role'] = 'admin';
        }

        if (Schema::hasColumn('users', 'restaurant_id')) {
            $payload['restaurant_id'] = null;
        }

        if (Schema::hasColumn('users', 'is_active')) {
            $payload['is_active'] = true;
        }

        $submittedAdmin = User::query()->where('email', $admin['admin_email'])->first();
        $seededAdmin = Schema::hasColumn('users', 'role')
            ? User::query()->where('email', 'admin@osdoo.test')->where('role', 'admin')->first()
            : null;

        if (! $submittedAdmin && $seededAdmin) {
            $seededAdmin->forceFill($payload)->save();

            return;
        }

        User::query()->updateOrCreate(
            ['email' => $admin['admin_email']],
            $payload
        );
    }

    // ─── Utilities ────────────────────────────────────────────────────

    private function isInstalled(): bool
    {
        return config('demo.enabled') || is_file($this->lockPath());
    }

    private function lockPath(): string
    {
        return storage_path('app/installed.lock');
    }

    private function lockedView(): View
    {
        return view('installer.locked');
    }

    private function state(): InstallerState
    {
        return new InstallerState();
    }

    private function detectAppUrl(Request $request): string
    {
        $scheme = $request->getScheme();
        $host = $request->getHost();
        $port = $request->getPort();

        $url = $scheme . '://' . $host;

        if (($scheme === 'http' && $port !== 80) || ($scheme === 'https' && $port !== 443)) {
            $url .= ':' . $port;
        }

        return $url;
    }

    private function appKeyIsMissing(): bool
    {
        $key = config('app.key');

        return empty($key);
    }

    private function logInstall(string $message, array $context = []): void
    {
        $logPath = storage_path('logs/install.log');

        try {
            File::ensureDirectoryExists(dirname($logPath));

            $timestamp = now()->toIso8601String();
            $line = "[{$timestamp}] {$message}";

            if ($context !== []) {
                $line .= ' ' . json_encode($context, JSON_UNESCAPED_SLASHES);
            }

            file_put_contents($logPath, $line . PHP_EOL, FILE_APPEND | LOCK_EX);
        } catch (Throwable) {
            // Logging failure must not break install flow.
        }
    }
}
