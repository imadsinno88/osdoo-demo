<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Analytics Report</title>
    <style>
        body { font-family: DejaVu Sans, sans-serif; color: #0f172a; font-size: 12px; }
        .header { margin-bottom: 16px; }
        .title { font-size: 20px; font-weight: 700; margin-bottom: 4px; }
        .meta { color: #475569; margin-bottom: 2px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
        th { background: #f1f5f9; font-weight: 700; }
    </style>
</head>
<body>
    <div class="header">
        <div class="title">Analytics Report</div>
        <div class="meta">Business: {{ $restaurant->name ?? 'Business' }}</div>
        <div class="meta">Date range: {{ $start_date ?? '' }} to {{ $end_date ?? '' }}</div>
        <div class="meta">Currency: {{ $currency ?? 'USD' }}</div>
    </div>

    <table>
        <thead>
            <tr>
                <th>Metric</th>
                <th>Amount</th>
            </tr>
        </thead>
        <tbody>
            <tr>
                <td>Gross revenue</td>
                <td>{{ $currency ?? 'USD' }} {{ number_format((float) ($gross_revenue ?? 0), 2) }}</td>
            </tr>
            <tr>
                <td>Total VAT collected</td>
                <td>{{ $currency ?? 'USD' }} {{ number_format((float) ($total_vat_collected ?? 0), 2) }}</td>
            </tr>
            <tr>
                <td>Net revenue before VAT</td>
                <td>{{ $currency ?? 'USD' }} {{ number_format((float) ($net_revenue_before_vat ?? 0), 2) }}</td>
            </tr>
        </tbody>
    </table>

    <table>
        <thead>
            <tr>
                <th>#</th>
                <th>Order</th>
                <th>Status</th>
                <th>VAT</th>
                <th>Total</th>
                <th>Created At</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($orders as $order)
                <tr>
                    <td>{{ $loop->iteration }}</td>
                    <td>{{ $order->order_number ?? ('#'.$order->id) }}</td>
                    <td>{{ ucfirst((string) ($order->status ?? 'unknown')) }}</td>
                    <td>{{ $currency ?? 'USD' }} {{ number_format((float) ($order->vat_amount ?? 0), 2) }}</td>
                    <td>{{ $currency ?? 'USD' }} {{ number_format((float) ($order->total ?? 0), 2) }}</td>
                    <td>{{ optional($order->created_at)->format('Y-m-d H:i') }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
</body>
</html>
