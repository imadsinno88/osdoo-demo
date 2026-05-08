<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RenderImportSeeder extends Seeder
{
    private array $allowedTables = [
        'restaurants',
        'categories',
        'marketplace_categories',
        'items',
        'payment_methods',
    ];

    public function run(): void
    {
        $path = database_path('seeders/data/osdoo.sql');

        if (! file_exists($path)) {
            throw new \RuntimeException('osdoo.sql not found');
        }

        $sql = file_get_contents($path);

        preg_match_all(
            '/INSERT INTO `(.*?)` \((.*?)\) VALUES\s*(.*?);/si',
            $sql,
            $matches,
            PREG_SET_ORDER
        );

        foreach ($matches as $match) {
            $table = trim($match[1]);

            if (! in_array($table, $this->allowedTables, true)) {
                continue;
            }

            $columns = array_map(
                fn ($column) => trim($column, " `\n\r\t"),
                explode(',', $match[2])
            );

            $rows = $this->splitRows(trim($match[3]));

            foreach ($rows as $rowSql) {
                $values = str_getcsv($rowSql, ',', "'", '\\');
                $data = [];

                foreach ($columns as $index => $column) {
                    $data[$column] = $this->normalizeValue($values[$index] ?? null);
                }

                if ($table === 'restaurants') {
                    unset($data['marketplace_tags']);
                }

                if ($table === 'categories' && (int) ($data['restaurant_id'] ?? 0) > 3) {
                    continue;
                }

                DB::table($table)->updateOrInsert(
                    ['id' => $data['id'] ?? null],
                    $data
                );
            }

            echo "Imported: {$table}\n";
        }

        echo "DONE IMPORTING DATA\n";
    }

    private function splitRows(string $valuesSql): array
    {
        preg_match_all('/\((.*?)\)(?:,|$)/si', $valuesSql, $matches);

        return $matches[1] ?? [];
    }

    private function normalizeValue($value)
    {
        if ($value === null) {
            return null;
        }

        $value = trim($value);

        if ($value === 'NULL' || $value === 'null') {
            return null;
        }

        if (strtolower($value) === 'current_timestamp()') {
            return now();
        }

        return $value;
    }
}