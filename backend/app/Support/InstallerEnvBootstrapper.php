<?php

namespace App\Support;

use RuntimeException;

class InstallerEnvBootstrapper
{
    /**
     * Drivers that must not depend on database tables while the installer is running.
     *
     * @var array<string, string>
     */
    private const INSTALLER_RUNTIME_DEFAULTS = [
        'SESSION_DRIVER' => 'file',
        'CACHE_STORE' => 'file',
        'QUEUE_CONNECTION' => 'sync',
        'LOG_CHANNEL' => 'stack',
    ];

    public function __construct(private readonly string $basePath)
    {
    }

    public static function isInstallerRequest(?string $requestUri): bool
    {
        $path = parse_url((string) $requestUri, PHP_URL_PATH);

        return $path === '/install' || (is_string($path) && str_starts_with($path, '/install/'));
    }

    public function ensureEnvFileExistsWithKey(): void
    {
        $envPath = $this->path('.env');

        if (!is_file($envPath)) {
            $this->copyExampleEnv($envPath);
        }

        $this->ensureAppKey($envPath);
        $this->ensureInstallerRuntimeDefaults($envPath);
    }

    private function copyExampleEnv(string $envPath): void
    {
        $examplePath = $this->path('.env.example');

        if (!is_file($examplePath)) {
            throw new RuntimeException('backend/.env.example is missing. Upload backend/.env.example, then refresh /install.');
        }

        if (!is_readable($examplePath)) {
            throw new RuntimeException('backend/.env.example exists but is not readable.');
        }

        if (!is_writable($this->basePath)) {
            throw new RuntimeException('The backend directory is not writable, so the installer cannot create backend/.env.');
        }

        if (!copy($examplePath, $envPath)) {
            throw new RuntimeException('Unable to create backend/.env from backend/.env.example.');
        }
    }

    private function ensureAppKey(string $envPath): void
    {
        $contents = $this->readEnv($envPath);

        if (!$this->appKeyIsMissing($contents)) {
            return;
        }

        if (!is_writable($envPath)) {
            throw new RuntimeException('backend/.env is not writable, so the installer cannot generate APP_KEY.');
        }

        $newline = str_contains($contents, "\r\n") ? "\r\n" : "\n";
        $keyLine = 'APP_KEY=base64:' . base64_encode(random_bytes(32));

        if (preg_match('/^[ \t]*APP_KEY[ \t]*=.*$/m', $contents) === 1) {
            $contents = preg_replace('/^[ \t]*APP_KEY[ \t]*=.*$/m', $keyLine, $contents, 1);
        } else {
            $contents = rtrim($contents, "\r\n") . $newline . $keyLine . $newline;
        }

        if (!is_string($contents) || file_put_contents($envPath, $contents, LOCK_EX) === false) {
            throw new RuntimeException('Unable to write APP_KEY to backend/.env.');
        }
    }

    private function ensureInstallerRuntimeDefaults(string $envPath): void
    {
        $contents = $this->readEnv($envPath);
        $updated = $this->withEnvValues($contents, self::INSTALLER_RUNTIME_DEFAULTS);

        if ($updated === $contents) {
            return;
        }

        if (!is_writable($envPath)) {
            throw new RuntimeException('backend/.env is not writable, so the installer cannot apply safe runtime defaults.');
        }

        if (file_put_contents($envPath, $updated, LOCK_EX) === false) {
            throw new RuntimeException('Unable to write safe installer runtime defaults to backend/.env.');
        }
    }

    private function appKeyIsMissing(string $contents): bool
    {
        if (preg_match('/^[ \t]*APP_KEY[ \t]*=[ \t]*(.*)[ \t]*$/m', $contents, $matches) !== 1) {
            return true;
        }

        $value = trim($matches[1]);
        $value = trim($value, '\'"');

        return $value === '' || strtolower($value) === 'null';
    }

    private function readEnv(string $envPath): string
    {
        if (!is_readable($envPath)) {
            throw new RuntimeException('backend/.env exists but is not readable.');
        }

        $contents = file_get_contents($envPath);

        if ($contents === false) {
            throw new RuntimeException('Unable to read backend/.env.');
        }

        return $contents;
    }

    /**
     * @param array<string, string> $values
     */
    private function withEnvValues(string $contents, array $values): string
    {
        $newline = str_contains($contents, "\r\n") ? "\r\n" : "\n";
        $lines = preg_split('/\R/', $contents);

        if ($lines === false) {
            throw new RuntimeException('Unable to parse backend/.env.');
        }

        foreach ($values as $key => $value) {
            $updated = false;
            $line = $key . '=' . $this->formatValue($value);

            foreach ($lines as $index => $existingLine) {
                if (preg_match('/^[ \t]*' . preg_quote($key, '/') . '[ \t]*=/', $existingLine) === 1) {
                    $lines[$index] = $line;
                    $updated = true;
                    break;
                }
            }

            if (!$updated) {
                $lines[] = $line;
            }
        }

        $result = implode($newline, $lines);

        if (!str_ends_with($result, $newline)) {
            $result .= $newline;
        }

        return $result;
    }

    private function formatValue(string $value): string
    {
        if ($value === '') {
            return '';
        }

        if (preg_match('/^[A-Za-z0-9_.,:\/-]+$/', $value) === 1) {
            return $value;
        }

        $escaped = str_replace(['\\', '"'], ['\\\\', '\"'], $value);

        return '"' . $escaped . '"';
    }

    private function path(string $path): string
    {
        return $this->basePath . DIRECTORY_SEPARATOR . $path;
    }
}
