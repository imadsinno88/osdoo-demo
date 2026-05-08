<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Admin Report</title>
    <style>
        body { font-family: DejaVu Sans, Arial, sans-serif; color: #0f172a; font-size: 12px; }
        .header { border-bottom: 1px solid #e2e8f0; padding-bottom: 10px; margin-bottom: 14px; }
        .title { font-size: 20px; font-weight: 700; margin: 0; }
        .subtitle { color: #475569; margin: 4px 0 0 0; }
        .section { margin-top: 16px; }
        .section h2 { font-size: 14px; margin: 0 0 8px 0; color: #1e293b; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #e2e8f0; padding: 7px; text-align: left; vertical-align: top; }
        th { background: #f8fafc; font-weight: 700; }
        .muted { color: #64748b; }
        .kpi { width: 24%; display: inline-block; margin-right: 1%; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px; box-sizing: border-box; }
        .kpi .label { color: #64748b; font-size: 11px; }
        .kpi .value { font-size: 16px; font-weight: 700; margin-top: 4px; }
    </style>
</head>
<body>
@php
    $metrics = $report['metrics'] ?? [];
    $platform = $report['platform'] ?? [];
@endphp

<div class="header">
    <h1 class="title">Platform Admin Report</h1>
    <p class="subtitle">
        Range: {{ strtoupper($report['range'] ?? 'DAILY') }}
        ({{ $report['start_date'] ?? '' }} to {{ $report['end_date'] ?? '' }})
    </p>
</div>

<div>
    <div class="kpi">
        <div class="label">Total Orders</div>
        <div class="value">{{ (int) ($metrics['total_orders'] ?? 0) }}</div>
    </div>
    <div class="kpi">
        <div class="label">Customers</div>
        <div class="value">{{ (int) ($metrics['customers_count'] ?? 0) }}</div>
    </div>
    <div class="kpi">
        <div class="label">Businesses</div>
        <div class="value">{{ (int) ($platform['businesses_count'] ?? 0) }}</div>
    </div>
    <div class="kpi">
        <div class="label">Currencies</div>
        <div class="value">{{ count($metrics['revenue_by_currency'] ?? []) }}</div>
    </div>
</div>

<div class="section">
    <h2>Revenue by Currency</h2>
    <table>
        <thead>
        <tr>
            <th>Currency</th>
            <th>Total Revenue</th>
        </tr>
        </thead>
        <tbody>
        @forelse(($metrics['revenue_by_currency'] ?? []) as $row)
            <tr>
                <td>{{ $row['currency'] ?? '' }}</td>
                <td>{{ number_format((float) ($row['total'] ?? 0), 2, '.', ',') }}</td>
            </tr>
        @empty
            <tr><td colspan="2" class="muted">No revenue data.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

<div class="section">
    <h2>VAT Collected by Currency</h2>
    <table>
        <thead>
        <tr>
            <th>Currency</th>
            <th>Total VAT</th>
        </tr>
        </thead>
        <tbody>
        @forelse(($metrics['vat_collected_by_currency'] ?? []) as $row)
            <tr>
                <td>{{ $row['currency'] ?? '' }}</td>
                <td>{{ number_format((float) ($row['total'] ?? 0), 2, '.', ',') }}</td>
            </tr>
        @empty
            <tr><td colspan="2" class="muted">No VAT data.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

<div class="section">
    <h2>Net Revenue Before VAT by Currency</h2>
    <table>
        <thead>
        <tr>
            <th>Currency</th>
            <th>Net Revenue Before VAT</th>
        </tr>
        </thead>
        <tbody>
        @forelse(($metrics['net_revenue_before_vat_by_currency'] ?? []) as $row)
            <tr>
                <td>{{ $row['currency'] ?? '' }}</td>
                <td>{{ number_format((float) ($row['total'] ?? 0), 2, '.', ',') }}</td>
            </tr>
        @empty
            <tr><td colspan="2" class="muted">No net revenue data.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

<div class="section">
    <h2>Average Order Value by Currency</h2>
    <table>
        <thead>
        <tr>
            <th>Currency</th>
            <th>Average</th>
            <th>Orders</th>
        </tr>
        </thead>
        <tbody>
        @forelse(($metrics['average_order_value_by_currency'] ?? []) as $row)
            <tr>
                <td>{{ $row['currency'] ?? '' }}</td>
                <td>{{ number_format((float) ($row['average'] ?? 0), 2, '.', ',') }}</td>
                <td>{{ (int) ($row['orders'] ?? 0) }}</td>
            </tr>
        @empty
            <tr><td colspan="3" class="muted">No average order value data.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

<div class="section">
    <h2>Orders by Status</h2>
    <table>
        <thead>
        <tr>
            <th>Status</th>
            <th>Count</th>
        </tr>
        </thead>
        <tbody>
        @php($statuses = $metrics['orders_by_status'] ?? [])
        @forelse($statuses as $status => $count)
            <tr>
                <td>{{ strtoupper((string) $status) }}</td>
                <td>{{ (int) $count }}</td>
            </tr>
        @empty
            <tr><td colspan="2" class="muted">No status data.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>

<div class="section">
    <h2>Top Items</h2>
    <table>
        <thead>
        <tr>
            <th>Item</th>
            <th>Quantity</th>
            <th>Revenue</th>
        </tr>
        </thead>
        <tbody>
        @forelse(($metrics['top_items'] ?? []) as $row)
            <tr>
                <td>{{ $row['name'] ?? '' }}</td>
                <td>{{ (int) ($row['quantity'] ?? 0) }}</td>
                <td>{{ number_format((float) ($row['revenue'] ?? 0), 2, '.', ',') }}</td>
            </tr>
        @empty
            <tr><td colspan="3" class="muted">No top item data.</td></tr>
        @endforelse
        </tbody>
    </table>
</div>
</body>
</html>
