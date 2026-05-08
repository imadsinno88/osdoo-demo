<?php

namespace App\Support;

use Illuminate\Support\Facades\File;
use RuntimeException;

class InstallerState
{
    public const LOCK_TTL_SECONDS = 1800;

    private string $path;

    private string $lockPath;

    public function __construct()
    {
        $dir = storage_path('app/installer');
        $this->path = $dir . '/state.json';
        $this->lockPath = $dir . '/installing.lock';
    }

    public function exists(): bool
    {
        return is_file($this->path);
    }

    public function all(): array
    {
        if (! $this->exists()) {
            return [];
        }

        $contents = file_get_contents($this->path);

        if ($contents === false) {
            return [];
        }

        $data = json_decode($contents, true);

        return is_array($data) ? $data : [];
    }

    public function get(string $key, mixed $default = null): mixed
    {
        $data = $this->all();

        if (array_key_exists($key, $data)) {
            return $data[$key];
        }

        foreach (explode('.', $key) as $segment) {
            if (! is_array($data) || ! array_key_exists($segment, $data)) {
                return $default;
            }

            $data = $data[$segment];
        }

        return $data;
    }

    public function put(string $key, mixed $value): void
    {
        $data = $this->all();
        $this->setNestedValue($data, $key, $value);
        $this->save($data);
    }

    public function merge(array $values): void
    {
        $data = array_merge($this->all(), $values);
        $this->save($data);
    }

    public function forget(string $key): void
    {
        $data = $this->all();
        $this->forgetNestedValue($data, $key);
        $this->save($data);
    }

    public function destroy(): void
    {
        $this->releaseInstallLock();

        if ($this->exists()) {
            @unlink($this->path);
        }

        $dir = dirname($this->path);

        if (is_dir($dir) && count((array) scandir($dir)) === 2) {
            @rmdir($dir);
        }
    }

    public function acquireInstallLock(): bool
    {
        if (is_file($this->lockPath) && $this->isInstallLockStale()) {
            @unlink($this->lockPath);
        }

        File::ensureDirectoryExists(dirname($this->lockPath));

        $handle = @fopen($this->lockPath, 'x');

        if ($handle === false) {
            return false;
        }

        fwrite($handle, json_encode([
            'pid' => getmypid(),
            'started_at' => time(),
        ], JSON_UNESCAPED_SLASHES));

        fclose($handle);

        return true;
    }

    public function releaseInstallLock(): void
    {
        if (is_file($this->lockPath)) {
            @unlink($this->lockPath);
        }
    }

    public function isInstallLocked(): bool
    {
        return is_file($this->lockPath) && ! $this->isInstallLockStale();
    }

    public function isInstallLockStale(): bool
    {
        if (! is_file($this->lockPath)) {
            return false;
        }

        $mtime = filemtime($this->lockPath);

        if ($mtime === false) {
            return true;
        }

        return (time() - $mtime) > self::LOCK_TTL_SECONDS;
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function steps(): array
    {
        $steps = $this->get('steps', []);

        return is_array($steps) ? $steps : [];
    }

    /**
     * @param array<string, mixed> $step
     */
    public function putStep(string $id, array $step): void
    {
        $this->put('steps.' . $id, array_merge($step, [
            'id' => $id,
            'updated_at' => now()->toIso8601String(),
        ]));
    }

    public function touch(): void
    {
        $this->put('updated_at', now()->toIso8601String());
    }

    public function refreshInstallLock(): void
    {
        if (is_file($this->lockPath)) {
            @touch($this->lockPath);
        }
    }

    private function save(array $data): void
    {
        $dir = dirname($this->path);

        File::ensureDirectoryExists($dir);

        $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);

        if (file_put_contents($this->path, $json, LOCK_EX) === false) {
            throw new RuntimeException('Unable to write installer state file.');
        }
    }

    private function setNestedValue(array &$data, string $key, mixed $value): void
    {
        $segments = explode('.', $key);
        $target = &$data;

        foreach ($segments as $index => $segment) {
            if ($index === count($segments) - 1) {
                $target[$segment] = $value;
                return;
            }

            if (! isset($target[$segment]) || ! is_array($target[$segment])) {
                $target[$segment] = [];
            }

            $target = &$target[$segment];
        }
    }

    private function forgetNestedValue(array &$data, string $key): void
    {
        $segments = explode('.', $key);
        $target = &$data;

        foreach ($segments as $index => $segment) {
            if (! is_array($target) || ! array_key_exists($segment, $target)) {
                return;
            }

            if ($index === count($segments) - 1) {
                unset($target[$segment]);
                return;
            }

            $target = &$target[$segment];
        }
    }
}
