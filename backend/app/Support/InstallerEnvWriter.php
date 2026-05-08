<?php

namespace App\Support;

use RuntimeException;

class InstallerEnvWriter
{
    /**
     * Only these keys can be written by the web installer.
     *
     * @var string[]
     */
    private const ALLOWED_KEYS = [
        'APP_NAME',
        'APP_URL',
        'DB_CONNECTION',
        'DB_HOST',
        'DB_PORT',
        'DB_DATABASE',
        'DB_USERNAME',
        'DB_PASSWORD',
        'FILESYSTEM_DISK',
        'SESSION_DRIVER',
        'CACHE_STORE',
        'QUEUE_CONNECTION',
        'LOG_CHANNEL',
    ];

    public function ensureEnvFileExists(): void
    {
        (new InstallerEnvBootstrapper(base_path()))->ensureEnvFileExistsWithKey();
    }

    public function writeInstallerRuntimeDefaults(): void
    {
        $this->write([
            'SESSION_DRIVER' => 'file',
            'CACHE_STORE' => 'file',
            'QUEUE_CONNECTION' => 'sync',
            'LOG_CHANNEL' => 'stack',
        ]);
    }

    /**
     * @param array<string, scalar|null> $values
     */
    public function write(array $values): void
    {
        $unknownKeys = array_diff(array_keys($values), self::ALLOWED_KEYS);

        if ($unknownKeys !== []) {
            throw new RuntimeException('Unsupported installer environment keys: ' . implode(', ', $unknownKeys));
        }

        $path = base_path('.env');

        if (!file_exists($path) || !is_writable($path)) {
            throw new RuntimeException('.env does not exist or is not writable.');
        }

        $contents = file_get_contents($path);

        if ($contents === false) {
            throw new RuntimeException('Unable to read .env.');
        }

        $newline = str_contains($contents, "\r\n") ? "\r\n" : "\n";
        $lines = preg_split('/\R/', $contents);

        if ($lines === false) {
            throw new RuntimeException('Unable to parse .env.');
        }

        foreach ($values as $key => $value) {
            $updated = false;
            $line = $key . '=' . $this->formatValue((string) ($value ?? ''));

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

        if (file_put_contents($path, $result, LOCK_EX) === false) {
            throw new RuntimeException('Unable to write .env.');
        }
    }

    private function formatValue(string $value): string
    {
        if ($value === '') {
            return '';
        }

        $escaped = str_replace(['\\', '"'], ['\\\\', '\"'], $value);

        return '"' . $escaped . '"';
    }
}
