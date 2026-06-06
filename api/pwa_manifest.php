<?php
/**
 * Dynamic PWA manifest driven by data/branding.json.
 * Linked from index.html so installed apps reflect custom branding.
 */
declare(strict_types=1);

header('Content-Type: application/manifest+json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: public, max-age=300');

$rootDir = dirname(__DIR__);
$dataFile = $rootDir . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'branding.json';
$defaultFile = $rootDir . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'branding.default.json';

function read_branding_manifest(string $dataFile, string $defaultFile): array
{
    $path = is_file($dataFile) ? $dataFile : $defaultFile;
    if (!is_file($path)) {
        return [];
    }
    $raw = @file_get_contents($path);
    $dec = is_string($raw) ? json_decode($raw, true) : null;
    return is_array($dec) ? $dec : [];
}

function api_base_url(): string
{
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $host = $_SERVER['HTTP_HOST'] ?? 'localhost';
    $script = $_SERVER['SCRIPT_NAME'] ?? '/api/pwa_manifest.php';
    $basePath = preg_replace('#/api/pwa_manifest\.php$#', '', $script) ?? '';
    if ($basePath === '') {
        $basePath = '/';
    }
    if (!str_ends_with($basePath, '/')) {
        $basePath .= '/';
    }
    return $scheme . '://' . $host . $basePath;
}

try {
    $branding = read_branding_manifest($dataFile, $defaultFile);
    $base = api_base_url();
    $updated = (string) ($branding['updatedAt'] ?? '');
    $v = $updated !== '' ? rawurlencode($updated) : '1';

    $assets = $branding['assets'] ?? [];
    $icons = [];

    if (!empty($assets['pwa192'])) {
        $icons[] = [
            'src' => $base . 'api/branding.php?asset=pwa192&v=' . $v,
            'sizes' => '192x192',
            'type' => 'image/png',
            'purpose' => 'any',
        ];
    } else {
        $icons[] = [
            'src' => $base . 'pwa-192x192.png',
            'sizes' => '192x192',
            'type' => 'image/png',
            'purpose' => 'any',
        ];
    }

    if (!empty($assets['pwa512'])) {
        $icons[] = [
            'src' => $base . 'api/branding.php?asset=pwa512&v=' . $v,
            'sizes' => '512x512',
            'type' => 'image/png',
            'purpose' => 'any',
        ];
        $icons[] = [
            'src' => $base . 'api/branding.php?asset=pwa512&v=' . $v,
            'sizes' => '512x512',
            'type' => 'image/png',
            'purpose' => 'maskable',
        ];
    } else {
        $icons[] = [
            'src' => $base . 'pwa-512x512.png',
            'sizes' => '512x512',
            'type' => 'image/png',
            'purpose' => 'any',
        ];
        $icons[] = [
            'src' => $base . 'pwa-512x512.png',
            'sizes' => '512x512',
            'type' => 'image/png',
            'purpose' => 'maskable',
        ];
    }

    $startUrl = $base;
    if (str_contains($base, '/pdf-tools/')) {
        $startUrl = $base . '?mode=launcher#launcher';
    } else {
        $startUrl = rtrim($base, '/') . '/?mode=launcher#launcher';
    }

    $manifest = [
        'name' => (string) ($branding['appName'] ?? 'PDFZaf - PDF Tools'),
        'short_name' => (string) ($branding['shortName'] ?? 'PDFZaf'),
        'description' => 'Secure, private, and fast all-in-one PDF tools that run entirely in your browser.',
        'theme_color' => (string) ($branding['themeColor'] ?? '#4f46e5'),
        'background_color' => '#ffffff',
        'display' => 'standalone',
        'orientation' => 'portrait',
        'start_url' => $startUrl,
        'scope' => $base,
        'icons' => $icons,
        'file_handlers' => [
            [
                'action' => $startUrl,
                'accept' => ['application/pdf' => ['.pdf']],
            ],
        ],
    ];

    echo json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => 'server']);
}
