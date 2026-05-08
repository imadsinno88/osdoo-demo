<?php

namespace App\Support;

/**
 * Great-circle distance (km) on the WGS84 sphere.
 * Same formula as osdoo-frontend/src/utils/haversineKm.js (haversineDistanceKm).
 */
final class HaversineKm
{
    private const EARTH_RADIUS_KM = 6371.0;

    public static function distanceKm(
        ?float $lat1,
        ?float $lng1,
        ?float $lat2,
        ?float $lng2
    ): ?float {
        if (! self::isValidLatLng($lat1, $lng1) || ! self::isValidLatLng($lat2, $lng2)) {
            return null;
        }

        $toRad = static fn (float $deg) => $deg * M_PI / 180.0;
        $dLat = $toRad($lat2 - $lat1);
        $dLng = $toRad($lng2 - $lng1);
        $a = sin($dLat / 2) * sin($dLat / 2)
            + cos($toRad($lat1)) * cos($toRad($lat2)) * sin($dLng / 2) * sin($dLng / 2);
        $c = 2.0 * asin(min(1.0, sqrt($a)));

        return self::EARTH_RADIUS_KM * $c;
    }

    private static function isValidLatLng(?float $lat, ?float $lng): bool
    {
        if ($lat === null || $lng === null) {
            return false;
        }

        return $lat >= -90.0 && $lat <= 90.0 && $lng >= -180.0 && $lng <= 180.0;
    }
}
