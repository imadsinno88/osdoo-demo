<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    // Localhost origins to strip — covers common dev variants
    private array $origins = [
        'http://127.0.0.1:8000',
        'http://localhost:8000',
        'http://127.0.0.1',
        'http://localhost',
    ];

    private array $targets = [
        ['table' => 'restaurants', 'column' => 'cover_image'],
        ['table' => 'categories',  'column' => 'image'],
        ['table' => 'items',       'column' => 'image'],
    ];

    public function up(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
    return;
}
        $totals = [];

        foreach ($this->targets as ['table' => $table, 'column' => $column]) {
            $updated = 0;

            foreach ($this->origins as $origin) {
                $affected = DB::table($table)
                    ->where($column, 'like', $origin . '/storage/%')
                    ->update([
                        $column => DB::raw(
                            "REPLACE(`{$column}`, " . DB::getPdo()->quote($origin) . ", '')"
                        ),
                    ]);

                $updated += $affected;
            }

            $totals["{$table}.{$column}"] = $updated;
        }

        // Verification — fail loudly if any localhost URLs survive
        foreach ($this->targets as ['table' => $table, 'column' => $column]) {
            foreach ($this->origins as $origin) {
                $remaining = DB::table($table)
                    ->where($column, 'like', $origin . '%')
                    ->count();

                if ($remaining > 0) {
                    throw new \RuntimeException(
                        "Normalization incomplete: {$remaining} row(s) in {$table}.{$column} still contain '{$origin}'."
                    );
                }
            }
        }

        // Print summary (visible during php artisan migrate)
        foreach ($totals as $key => $count) {
            $label = str_pad($key, 30);
            echo "  {$label} {$count} row(s) updated\n";
        }

        $grand = array_sum($totals);
        echo "  Total rows normalized: {$grand}\n";
        echo "  Verification passed — no localhost URLs remain.\n";
    }

    public function down(): void
    {
        // Intentionally a no-op: we cannot recover the original host without
        // knowing which rows were changed and what the original origin was.
    }
};
