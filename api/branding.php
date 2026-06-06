<?php
/**
 * Branding configuration API for pdf-tools.
 *
 * Setup:
 *   1. Set BRANDING_ADMIN_KEY in the project .env file (read by PHP directly) or create data/branding_secret.php:
 *      <?php return 'your-secret-key';
 *   2. Visit https://localhost/pdf-tools/#branding and enter the key.
 *   3. Customize logo, favicon, footer text, app name, etc.
 *
 * GET  /api/branding.php                    — public branding JSON
 * GET  /api/branding.php?asset=logo         — serve uploaded asset
 * GET  /api/branding.php?custom_ad=id       — serve custom ad file
 * POST /api/branding.php                    — auth, save, reset, upload (Bearer token)
 */
declare(strict_types=1);

/** Allow Vite dev server (port 3000) to call this API cross-origin when not proxied. */
function send_cors_headers(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $allowed = [
        'http://localhost:3000',
        'https://localhost:3000',
        'http://127.0.0.1:3000',
        'https://127.0.0.1:3000',
        'http://localhost:8080',
        'https://localhost:8080',
        'http://127.0.0.1:8080',
        'https://127.0.0.1:8080',
    ];
    if ($origin !== '' && in_array($origin, $allowed, true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization');
        header('Vary: Origin');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

send_cors_headers();

$rootDir = dirname(__DIR__);
$dataDir = $rootDir . DIRECTORY_SEPARATOR . 'data';
$brandingDir = $dataDir . DIRECTORY_SEPARATOR . 'branding';
$assetsDir = $brandingDir . DIRECTORY_SEPARATOR . 'assets';
$customAdsDir = $brandingDir . DIRECTORY_SEPARATOR . 'custom-ads';
$dataFile = $dataDir . DIRECTORY_SEPARATOR . 'branding.json';
$defaultFile = $dataDir . DIRECTORY_SEPARATOR . 'branding.default.json';
$secretFile = $dataDir . DIRECTORY_SEPARATOR . 'branding_secret.php';
$attemptsFile = $dataDir . DIRECTORY_SEPARATOR . 'branding_auth_attempts.json';

const TOKEN_TTL_SECONDS = 3600;
const MAX_AUTH_ATTEMPTS = 5;
const AUTH_WINDOW_SECONDS = 60;

const ASSET_MAP = [
    'logo' => ['file' => 'logo.png', 'maxBytes' => 524288, 'mimes' => ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']],
    'favicon' => ['file' => 'favicon.ico', 'maxBytes' => 262144, 'mimes' => ['image/x-icon', 'image/vnd.microsoft.icon', 'image/png', 'image/jpeg', 'image/webp']],
    'pwa192' => ['file' => 'pwa192.png', 'maxBytes' => 524288, 'mimes' => ['image/png', 'image/jpeg', 'image/webp']],
    'pwa512' => ['file' => 'pwa512.png', 'maxBytes' => 1048576, 'mimes' => ['image/png', 'image/jpeg', 'image/webp']],
];

const CUSTOM_AD_IMAGE_MAX_BYTES = 2097152;
const CUSTOM_AD_PDF_MAX_BYTES = 5242880;

const CUSTOM_AD_MIMES = [
    'image/png' => 'png',
    'image/jpeg' => 'jpg',
    'image/webp' => 'webp',
    'image/gif' => 'gif',
    'image/svg+xml' => 'svg',
    'application/pdf' => 'pdf',
];

const ALLOWED_AD_MODES = ['none', 'adsense', 'custom'];
const ALLOWED_AD_PLACEMENTS = ['sidebar', 'footer', 'leftRail', 'rightRail'];
const ALLOWED_CUSTOM_BANNER_ROTATIONS = ['random', 'roundRobin'];
const ALLOWED_ROBOTS = [
    'index, follow',
    'noindex, follow',
    'index, nofollow',
    'noindex, nofollow',
    'noindex, nofollow, noarchive',
];

/**
 * Parse project .env (Vite/Node style). Apache/PHP does not load .env automatically.
 *
 * @return array<string, string>
 */
function parse_env_file(string $path): array
{
    if (!is_file($path)) {
        return [];
    }
    $raw = @file_get_contents($path);
    if ($raw === false || $raw === '') {
        return [];
    }
    $out = [];
    foreach (preg_split('/\R/', $raw) ?: [] as $line) {
        $line = trim($line);
        if ($line === '' || str_starts_with($line, '#')) {
            continue;
        }
        if (!str_contains($line, '=')) {
            continue;
        }
        [$name, $value] = explode('=', $line, 2);
        $name = trim($name);
        $value = trim($value);
        if ($name === '') {
            continue;
        }
        if (
            (str_starts_with($value, '"') && str_ends_with($value, '"'))
            || (str_starts_with($value, "'") && str_ends_with($value, "'"))
        ) {
            $value = substr($value, 1, -1);
        }
        $out[$name] = $value;
    }
    return $out;
}

function load_admin_key(string $secretFile, string $rootDir): ?string
{
    $key = getenv('BRANDING_ADMIN_KEY');
    if (is_string($key) && trim($key) !== '') {
        return trim($key);
    }

    $envPath = $rootDir . DIRECTORY_SEPARATOR . '.env';
    $env = parse_env_file($envPath);
    if (isset($env['BRANDING_ADMIN_KEY']) && trim($env['BRANDING_ADMIN_KEY']) !== '') {
        return trim($env['BRANDING_ADMIN_KEY']);
    }

    if (is_file($secretFile)) {
        $val = include $secretFile;
        if (is_string($val) && trim($val) !== '') {
            return trim($val);
        }
    }
    return null;
}

function ensure_dirs(string $dataDir, string $brandingDir, string $assetsDir, string $customAdsDir): void
{
    foreach ([$dataDir, $brandingDir, $assetsDir, $customAdsDir] as $dir) {
        if (!is_dir($dir)) {
            if (!@mkdir($dir, 0750, true) && !is_dir($dir)) {
                throw new RuntimeException('storage_dir');
            }
        }
    }
}

/**
 * @return array<string, mixed>
 */
function default_seo_block(): array
{
    return [
        'siteDescription' => '',
        'keywords' => '',
        'robots' => 'index, follow',
        'canonicalBase' => '',
        'googleSiteVerification' => '',
        'ogSiteName' => '',
    ];
}

/**
 * @return array<string, mixed>
 */
function default_ads_block(): array
{
    return [
        'sidebarMode' => 'none',
        'footerMode' => 'none',
        'leftRailMode' => 'none',
        'rightRailMode' => 'none',
        'adsenseClient' => '',
        'adsenseSlotSidebar' => '',
        'adsenseSlotFooter' => '',
        'adsenseSlotLeftRail' => '',
        'adsenseSlotRightRail' => '',
        'customBannerRotation' => 'random',
    ];
}

/**
 * Merge missing keys from defaults for backward compatibility.
 *
 * @param array<string, mixed> $data
 * @param array<string, mixed> $defaults
 * @return array<string, mixed>
 */
function merge_branding_defaults(array $data, array $defaults): array
{
    foreach ($defaults as $key => $value) {
        if (!array_key_exists($key, $data)) {
            $data[$key] = $value;
        } elseif (is_array($value) && is_array($data[$key]) && !array_is_list($value)) {
            $data[$key] = merge_branding_defaults($data[$key], $value);
        }
    }
    if (!isset($data['customAds']) || !is_array($data['customAds'])) {
        $data['customAds'] = [];
    }
    return $data;
}

function read_default(string $defaultFile): array
{
    if (!is_file($defaultFile)) {
        return [
            'appName' => 'PDFZaf - PDF Tools',
            'shortName' => 'PDFZaf',
            'subtitle' => 'PDF Tools',
            'footerTagline' => '100% Client-Side Privacy',
            'footerCopyright' => '© {{year}} PDFZaf - PDF Tools • Built for Privacy',
            'pdfProducer' => 'PDFZaf - PDF Tools',
            'themeColor' => '#4f46e5',
            'assets' => ['logo' => false, 'favicon' => false, 'pwa192' => false, 'pwa512' => false],
            'enabledMenuTools' => [],
            'enabledConvertTabs' => [],
            'seo' => default_seo_block(),
            'ads' => default_ads_block(),
            'customAds' => [],
            'updatedAt' => gmdate('c'),
        ];
    }
    $raw = @file_get_contents($defaultFile);
    $dec = is_string($raw) ? json_decode($raw, true) : null;
    $base = is_array($dec) ? $dec : [];
    return merge_branding_defaults($base, [
        'seo' => default_seo_block(),
        'ads' => default_ads_block(),
        'customAds' => [],
    ]);
}

function read_branding(string $dataFile, string $defaultFile): array
{
    if (!is_file($dataFile)) {
        $defaults = read_default($defaultFile);
        $json = json_encode($defaults, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        if ($json !== false) {
            @file_put_contents($dataFile, $json, LOCK_EX);
        }
        return $defaults;
    }
    $raw = @file_get_contents($dataFile);
    if ($raw === false || $raw === '') {
        return read_default($defaultFile);
    }
    $dec = json_decode($raw, true);
    if (!is_array($dec)) {
        return read_default($defaultFile);
    }
    return merge_branding_defaults($dec, read_default($defaultFile));
}

/**
 * Repair storage shape and auto-enable custom display modes when enabled banners exist.
 *
 * @param array<string, mixed> $branding
 */
function normalize_branding_storage(array &$branding): bool
{
    $changed = false;

    if (isset($branding['assets']) && is_array($branding['assets']) && array_key_exists('customAds', $branding['assets'])) {
        unset($branding['assets']['customAds']);
        $changed = true;
    }

    if (isset($branding['seo']) && is_array($branding['seo']) && array_key_exists('customAds', $branding['seo'])) {
        unset($branding['seo']['customAds']);
        $changed = true;
    }

    if (!isset($branding['ads']) || !is_array($branding['ads'])) {
        $branding['ads'] = default_ads_block();
        $changed = true;
    } elseif (array_key_exists('customAds', $branding['ads'])) {
        unset($branding['ads']['customAds']);
        $changed = true;
    }

    $customAds = $branding['customAds'] ?? [];
    if (!is_array($customAds)) {
        $branding['customAds'] = [];
        return $changed;
    }

    $needSidebar = false;
    $needFooter = false;
    $needLeftRail = false;
    $needRightRail = false;
    foreach ($customAds as $ad) {
        if (!is_array($ad)) {
            continue;
        }
        $enabled = !isset($ad['enabled']) || !empty($ad['enabled']);
        if (!$enabled || !is_custom_ad_schedule_active($ad)) {
            continue;
        }
        $placements = sanitize_ad_placements($ad['placements'] ?? []);
        if (in_array('sidebar', $placements, true)) {
            $needSidebar = true;
        }
        if (in_array('footer', $placements, true)) {
            $needFooter = true;
        }
        if (in_array('leftRail', $placements, true)) {
            $needLeftRail = true;
        }
        if (in_array('rightRail', $placements, true)) {
            $needRightRail = true;
        }
    }

    if ($needSidebar && ($branding['ads']['sidebarMode'] ?? 'none') === 'none') {
        $branding['ads']['sidebarMode'] = 'custom';
        $changed = true;
    }
    if ($needFooter && ($branding['ads']['footerMode'] ?? 'none') === 'none') {
        $branding['ads']['footerMode'] = 'custom';
        $changed = true;
    }
    if ($needLeftRail && ($branding['ads']['leftRailMode'] ?? 'none') === 'none') {
        $branding['ads']['leftRailMode'] = 'custom';
        $changed = true;
    }
    if ($needRightRail && ($branding['ads']['rightRailMode'] ?? 'none') === 'none') {
        $branding['ads']['rightRailMode'] = 'custom';
        $changed = true;
    }

    return $changed;
}

/**
 * Keep JSON asset flags aligned with files on disk (flags can drift after manual edits or partial writes).
 *
 * @param array<string, mixed> $branding
 */
function sync_branding_asset_flags(array &$branding, string $assetsDir): bool
{
    if (!isset($branding['assets']) || !is_array($branding['assets'])) {
        $branding['assets'] = [];
    }
    $changed = false;
    foreach (ASSET_MAP as $key => $cfg) {
        $path = $assetsDir . DIRECTORY_SEPARATOR . $cfg['file'];
        $exists = is_file($path) && filesize($path) > 0;
        $current = !empty($branding['assets'][$key]);
        if ($exists !== $current) {
            $branding['assets'][$key] = $exists;
            $changed = true;
        }
    }
    return $changed;
}

function read_branding_normalized(string $dataFile, string $defaultFile, string $assetsDir): array
{
    $data = read_branding($dataFile, $defaultFile);
    $changed = normalize_branding_storage($data);
    if (sync_branding_asset_flags($data, $assetsDir)) {
        $changed = true;
    }
    if ($changed) {
        write_branding($dataFile, $data);
        $data = read_branding($dataFile, $defaultFile);
    }
    return $data;
}

function write_branding(string $dataFile, array $data): bool
{
    normalize_branding_storage($data);
    $data['updatedAt'] = gmdate('c');
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    if ($json === false) {
        return false;
    }
    return @file_put_contents($dataFile, $json, LOCK_EX) !== false;
}

function sanitize_text(string $value, int $maxLen): string
{
    $value = strip_tags($value);
    $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $value) ?? '';
    if (mb_strlen($value) > $maxLen) {
        $value = mb_substr($value, 0, $maxLen);
    }
    return trim($value);
}

function sanitize_hex_color(string $value): string
{
    $value = trim($value);
    if (preg_match('/^#[0-9a-fA-F]{6}$/', $value)) {
        return strtolower($value);
    }
    return '#4f46e5';
}

function sanitize_url(string $value, int $maxLen = 500): string
{
    $value = trim($value);
    if ($value === '') {
        return '';
    }
    if (mb_strlen($value) > $maxLen) {
        $value = mb_substr($value, 0, $maxLen);
    }
    if (!preg_match('/^https?:\/\//i', $value)) {
        return '';
    }
    $filtered = filter_var($value, FILTER_VALIDATE_URL);
    return is_string($filtered) ? $filtered : '';
}

function sanitize_ad_mode(string $value): string
{
    $value = strtolower(trim($value));
    return in_array($value, ALLOWED_AD_MODES, true) ? $value : 'none';
}

function sanitize_custom_banner_rotation(string $value): string
{
    $value = trim($value);
    if ($value === 'roundRobin') {
        return 'roundRobin';
    }
    return 'random';
}

/**
 * @param mixed $input
 * @return list<string>
 */
function sanitize_ad_placements($input): array
{
    if (!is_array($input)) {
        return ['sidebar', 'footer'];
    }
    $out = [];
    foreach ($input as $p) {
        $p = is_string($p) ? strtolower(trim($p)) : '';
        if (in_array($p, ALLOWED_AD_PLACEMENTS, true) && !in_array($p, $out, true)) {
            $out[] = $p;
        }
    }
    return $out !== [] ? $out : ['sidebar', 'footer'];
}

function sanitize_robots(string $value): string
{
    $value = trim($value);
    if (in_array($value, ALLOWED_ROBOTS, true)) {
        return $value;
    }
    return 'index, follow';
}

function sanitize_adsense_client(string $value): string
{
    $value = trim($value);
    if ($value === '') {
        return '';
    }
    if (preg_match('/^ca-pub-[0-9]+$/', $value)) {
        return $value;
    }
    return '';
}

function sanitize_adsense_slot(string $value): string
{
    $value = trim($value);
    if ($value === '') {
        return '';
    }
    if (preg_match('/^[0-9]{1,20}$/', $value)) {
        return $value;
    }
    return '';
}

function sanitize_custom_ad_id(string $value): string
{
    $value = trim($value);
    if (preg_match('/^[a-f0-9]{8,32}$/', $value)) {
        return $value;
    }
    return '';
}

function sanitize_ad_date(?string $value): string
{
    if ($value === null) {
        return '';
    }
    $value = trim($value);
    if ($value === '') {
        return '';
    }
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
        return '';
    }
    $dt = DateTime::createFromFormat('Y-m-d', $value);
    if ($dt === false || $dt->format('Y-m-d') !== $value) {
        return '';
    }
    return $value;
}

function utc_date_string(?DateTimeInterface $when = null): string
{
    $dt = $when ?? new DateTimeImmutable('now', new DateTimeZone('UTC'));
    return $dt->format('Y-m-d');
}

/**
 * @param array<string, mixed> $ad
 */
function is_custom_ad_schedule_active(array $ad, ?string $todayUtc = null): bool
{
    $today = $todayUtc ?? utc_date_string();
    $from = sanitize_ad_date(isset($ad['activeFrom']) ? (string) $ad['activeFrom'] : '');
    $to = sanitize_ad_date(isset($ad['activeTo']) ? (string) $ad['activeTo'] : '');
    if ($from !== '' && $today < $from) {
        return false;
    }
    if ($to !== '' && $today > $to) {
        return false;
    }
    return true;
}

/**
 * @param array<string, mixed> $ad
 * @return 'active'|'scheduled'|'expired'|'disabled'
 */
function custom_ad_schedule_status(array $ad, ?string $todayUtc = null): string
{
    $enabled = !isset($ad['enabled']) || !empty($ad['enabled']);
    if (!$enabled) {
        return 'disabled';
    }
    $today = $todayUtc ?? utc_date_string();
    $from = sanitize_ad_date(isset($ad['activeFrom']) ? (string) $ad['activeFrom'] : '');
    $to = sanitize_ad_date(isset($ad['activeTo']) ? (string) $ad['activeTo'] : '');
    if ($from !== '' && $today < $from) {
        return 'scheduled';
    }
    if ($to !== '' && $today > $to) {
        return 'expired';
    }
    return 'active';
}

function is_custom_ad_date_range_valid(string $activeFrom, string $activeTo): bool
{
    if ($activeFrom === '' || $activeTo === '') {
        return true;
    }
    return $activeFrom <= $activeTo;
}

/**
 * @param array<string, mixed> $seoInput
 * @param array<string, mixed> $existing
 * @return array<string, mixed>
 */
function sanitize_seo_block(array $seoInput, array $existing): array
{
    $base = merge_branding_defaults($existing, default_seo_block());
    return [
        'siteDescription' => sanitize_text((string) ($seoInput['siteDescription'] ?? $base['siteDescription']), 300),
        'keywords' => sanitize_text((string) ($seoInput['keywords'] ?? $base['keywords']), 500),
        'robots' => sanitize_robots((string) ($seoInput['robots'] ?? $base['robots'])),
        'canonicalBase' => sanitize_url((string) ($seoInput['canonicalBase'] ?? $base['canonicalBase']), 500),
        'googleSiteVerification' => sanitize_text((string) ($seoInput['googleSiteVerification'] ?? $base['googleSiteVerification']), 100),
        'ogSiteName' => sanitize_text((string) ($seoInput['ogSiteName'] ?? $base['ogSiteName']), 120),
    ];
}

/**
 * @param array<string, mixed> $adsInput
 * @param array<string, mixed> $existing
 * @return array<string, mixed>
 */
function sanitize_ads_block(array $adsInput, array $existing): array
{
    $base = merge_branding_defaults($existing, default_ads_block());
    return [
        'sidebarMode' => sanitize_ad_mode((string) ($adsInput['sidebarMode'] ?? $base['sidebarMode'])),
        'footerMode' => sanitize_ad_mode((string) ($adsInput['footerMode'] ?? $base['footerMode'])),
        'leftRailMode' => sanitize_ad_mode((string) ($adsInput['leftRailMode'] ?? $base['leftRailMode'])),
        'rightRailMode' => sanitize_ad_mode((string) ($adsInput['rightRailMode'] ?? $base['rightRailMode'])),
        'adsenseClient' => sanitize_adsense_client((string) ($adsInput['adsenseClient'] ?? $base['adsenseClient'])),
        'adsenseSlotSidebar' => sanitize_adsense_slot((string) ($adsInput['adsenseSlotSidebar'] ?? $base['adsenseSlotSidebar'])),
        'adsenseSlotFooter' => sanitize_adsense_slot((string) ($adsInput['adsenseSlotFooter'] ?? $base['adsenseSlotFooter'])),
        'adsenseSlotLeftRail' => sanitize_adsense_slot((string) ($adsInput['adsenseSlotLeftRail'] ?? $base['adsenseSlotLeftRail'])),
        'adsenseSlotRightRail' => sanitize_adsense_slot((string) ($adsInput['adsenseSlotRightRail'] ?? $base['adsenseSlotRightRail'])),
        'customBannerRotation' => sanitize_custom_banner_rotation((string) ($adsInput['customBannerRotation'] ?? $base['customBannerRotation'])),
    ];
}

/**
 * @param list<array<string, mixed>>|null $input
 * @param list<array<string, mixed>> $existing
 * @return list<array<string, mixed>>
 */
function sanitize_custom_ads_list(?array $input, array $existing): array
{
    if (!is_array($input)) {
        return $existing;
    }
    $existingById = [];
    foreach ($existing as $ad) {
        if (is_array($ad) && isset($ad['id'])) {
            $existingById[(string) $ad['id']] = $ad;
        }
    }
    $out = [];
    foreach ($input as $item) {
        if (!is_array($item) || !isset($item['id'])) {
            continue;
        }
        $id = sanitize_custom_ad_id((string) $item['id']);
        if ($id === '' || !isset($existingById[$id])) {
            continue;
        }
        $prev = $existingById[$id];
        $activeFrom = sanitize_ad_date(
            array_key_exists('activeFrom', $item)
                ? (string) $item['activeFrom']
                : (string) ($prev['activeFrom'] ?? '')
        );
        $activeTo = sanitize_ad_date(
            array_key_exists('activeTo', $item)
                ? (string) $item['activeTo']
                : (string) ($prev['activeTo'] ?? '')
        );
        $row = [
            'id' => $id,
            'label' => sanitize_text((string) ($item['label'] ?? $prev['label'] ?? 'Banner'), 120),
            'linkUrl' => sanitize_url((string) ($item['linkUrl'] ?? $prev['linkUrl'] ?? '')),
            'openInNewTab' => array_key_exists('openInNewTab', $item) ? (bool) $item['openInNewTab'] : (bool) ($prev['openInNewTab'] ?? true),
            'enabled' => array_key_exists('enabled', $item) ? (bool) $item['enabled'] : (bool) ($prev['enabled'] ?? true),
            'activeFrom' => $activeFrom,
            'activeTo' => $activeTo,
            'placements' => sanitize_ad_placements($item['placements'] ?? $prev['placements'] ?? []),
            'filename' => (string) ($prev['filename'] ?? $id . '.png'),
            'mime' => (string) ($prev['mime'] ?? 'image/png'),
        ];
        if (isset($prev['fileSizeBytes']) && is_numeric($prev['fileSizeBytes'])) {
            $row['fileSizeBytes'] = (int) $prev['fileSizeBytes'];
        }
        $out[] = $row;
    }
    // Preserve ads not included in update payload
    $updatedIds = array_column($out, 'id');
    foreach ($existing as $ad) {
        if (is_array($ad) && isset($ad['id']) && !in_array((string) $ad['id'], $updatedIds, true)) {
            $out[] = $ad;
        }
    }
    return $out;
}

function generate_custom_ad_id(): string
{
    return bin2hex(random_bytes(8));
}

function delete_all_custom_ads(string $customAdsDir, array &$branding): void
{
    if (is_dir($customAdsDir)) {
        foreach (glob($customAdsDir . DIRECTORY_SEPARATOR . '*') ?: [] as $file) {
            if (is_file($file)) {
                @unlink($file);
            }
        }
    }
    $branding['customAds'] = [];
}

function find_custom_ad(array $branding, string $id): ?array
{
    $ads = $branding['customAds'] ?? [];
    if (!is_array($ads)) {
        return null;
    }
    foreach ($ads as $ad) {
        if (is_array($ad) && isset($ad['id']) && (string) $ad['id'] === $id) {
            return $ad;
        }
    }
    return null;
}

function serve_custom_ad(string $id, string $customAdsDir, array $branding): void
{
    $id = sanitize_custom_ad_id($id);
    if ($id === '') {
        http_response_code(404);
        exit;
    }
    $ad = find_custom_ad($branding, $id);
    if ($ad === null) {
        http_response_code(404);
        exit;
    }
    $filename = (string) ($ad['filename'] ?? '');
    if ($filename === '' || str_contains($filename, '..') || str_contains($filename, DIRECTORY_SEPARATOR)) {
        http_response_code(404);
        exit;
    }
    $path = $customAdsDir . DIRECTORY_SEPARATOR . $filename;
    if (!is_file($path)) {
        http_response_code(404);
        exit;
    }
    $mime = (string) ($ad['mime'] ?? '');
    if ($mime === '' || !isset(CUSTOM_AD_MIMES[$mime])) {
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($path) ?: 'application/octet-stream';
    }
    header('Content-Type: ' . $mime);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: public, max-age=3600');
    $updated = $branding['updatedAt'] ?? '';
    if ($updated !== '') {
        header('ETag: "' . md5($updated . $id) . '"');
    }
    readfile($path);
    exit;
}

const ALLOWED_MENU_TOOLS = [
    'VIEW', 'ANNOTATE', 'MERGE', 'SPLIT', 'REORGANIZE', 'ROTATE',
    'COMPRESS', 'REPAIR', 'WATERMARK', 'NUMBER_PAGES', 'METADATA',
    'SIGN', 'CONVERT', 'IMAGE_CONVERTER', 'FORM_FILLER', 'ENCRYPT',
    'HASH', 'STEGANOGRAPHY', 'OCR', 'HELP', 'ABOUT', 'GUIDES', 'BRANDING',
];

const ALLOWED_CONVERT_TABS = [
    'image-converter', 'img-to-pdf', 'pdf-to-img', 'img-to-svg', 'svg-to-img',
    'mirror-pdf', 'pdf-diff', 'flatten-pdf', 'grayscale-pdf', 'scramble-pdf',
    'unscramble-pdf', 'pdfa-archive', 'pdf-to-office', 'text-extract',
    'pdf-to-base64', 'base64-to-pdf', 'expire-pdf',
];

/**
 * @param array<string, mixed>|null $input
 * @param list<string> $allowedIds
 * @return array<string, bool>
 */
function sanitize_bool_map(?array $input, array $allowedIds): array
{
    if (!is_array($input)) {
        return [];
    }
    $out = [];
    foreach ($allowedIds as $id) {
        if (array_key_exists($id, $input)) {
            $out[$id] = (bool) $input[$id];
        }
    }
    return $out;
}

function client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return is_string($ip) ? $ip : '0.0.0.0';
}

function check_rate_limit(string $attemptsFile, string $ip): bool
{
    $now = time();
    $data = [];
    if (is_file($attemptsFile)) {
        $raw = @file_get_contents($attemptsFile);
        $dec = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($dec)) {
            $data = $dec;
        }
    }
    $entry = $data[$ip] ?? ['count' => 0, 'windowStart' => $now];
    if ($now - (int) $entry['windowStart'] > AUTH_WINDOW_SECONDS) {
        $entry = ['count' => 0, 'windowStart' => $now];
    }
    return (int) $entry['count'] < MAX_AUTH_ATTEMPTS;
}

function record_failed_auth(string $attemptsFile, string $ip): void
{
    $now = time();
    $data = [];
    if (is_file($attemptsFile)) {
        $raw = @file_get_contents($attemptsFile);
        $dec = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($dec)) {
            $data = $dec;
        }
    }
    $entry = $data[$ip] ?? ['count' => 0, 'windowStart' => $now];
    if ($now - (int) $entry['windowStart'] > AUTH_WINDOW_SECONDS) {
        $entry = ['count' => 0, 'windowStart' => $now];
    }
    $entry['count'] = (int) $entry['count'] + 1;
    $data[$ip] = $entry;
    @file_put_contents($attemptsFile, json_encode($data), LOCK_EX);
}

function signing_secret(string $adminKey): string
{
    return hash('sha256', 'pdf-tools-branding:' . $adminKey, true);
}

function create_token(string $adminKey): string
{
    $exp = time() + TOKEN_TTL_SECONDS;
    $payload = (string) $exp;
    $sig = hash_hmac('sha256', $payload, signing_secret($adminKey));
    return base64_encode($payload . '.' . $sig);
}

function verify_token(string $token, string $adminKey): bool
{
    $decoded = base64_decode($token, true);
    if ($decoded === false || !str_contains($decoded, '.')) {
        return false;
    }
    [$expStr, $sig] = explode('.', $decoded, 2);
    if (!ctype_digit($expStr)) {
        return false;
    }
    $exp = (int) $expStr;
    if ($exp < time()) {
        return false;
    }
    $expected = hash_hmac('sha256', $expStr, signing_secret($adminKey));
    return hash_equals($expected, $sig);
}

function get_bearer_token(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (is_string($header) && preg_match('/^Bearer\s+(\S+)$/i', $header, $m)) {
        return $m[1];
    }
    return null;
}

function resolve_auth_token(?array $input = null, ?array $post = null): ?string
{
    $token = get_bearer_token();
    if ($token !== null && $token !== '') {
        return $token;
    }
    if (is_array($input) && isset($input['token']) && is_string($input['token'])) {
        $t = trim($input['token']);
        if ($t !== '') {
            return $t;
        }
    }
    if (is_array($post) && isset($post['token']) && is_string($post['token'])) {
        $t = trim($post['token']);
        if ($t !== '') {
            return $t;
        }
    }
    return null;
}

function require_valid_token(?array $input, ?array $post, string $adminKey): ?string
{
    $token = resolve_auth_token($input, $post);
    if ($token === null || !verify_token($token, $adminKey)) {
        return null;
    }
    return $token;
}

function serve_asset(string $assetKey, string $assetsDir, array $branding): void
{
    if (!isset(ASSET_MAP[$assetKey])) {
        http_response_code(404);
        exit;
    }
    $filename = ASSET_MAP[$assetKey]['file'];
    $path = $assetsDir . DIRECTORY_SEPARATOR . $filename;
    if (!is_file($path)) {
        http_response_code(404);
        exit;
    }
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($path) ?: 'application/octet-stream';
    header('Content-Type: ' . $mime);
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: public, max-age=3600');
    $updated = $branding['updatedAt'] ?? '';
    if ($updated !== '') {
        header('ETag: "' . md5($updated . $assetKey) . '"');
    }
    readfile($path);
    exit;
}

function public_branding_response(array $branding): array
{
    $menuTools = $branding['enabledMenuTools'] ?? [];
    $convertTabs = $branding['enabledConvertTabs'] ?? [];
    $seo = merge_branding_defaults(
        is_array($branding['seo'] ?? null) ? $branding['seo'] : [],
        default_seo_block()
    );
    $ads = merge_branding_defaults(
        is_array($branding['ads'] ?? null) ? $branding['ads'] : [],
        default_ads_block()
    );
    $customAds = [];
    if (isset($branding['customAds']) && is_array($branding['customAds'])) {
        foreach ($branding['customAds'] as $ad) {
            if (!is_array($ad) || !isset($ad['id'])) {
                continue;
            }
            $entry = [
                'id' => (string) $ad['id'],
                'label' => (string) ($ad['label'] ?? 'Banner'),
                'linkUrl' => (string) ($ad['linkUrl'] ?? ''),
                'openInNewTab' => !empty($ad['openInNewTab']),
                'enabled' => !isset($ad['enabled']) || !empty($ad['enabled']),
                'activeFrom' => sanitize_ad_date(isset($ad['activeFrom']) ? (string) $ad['activeFrom'] : ''),
                'activeTo' => sanitize_ad_date(isset($ad['activeTo']) ? (string) $ad['activeTo'] : ''),
                'placements' => sanitize_ad_placements($ad['placements'] ?? []),
                'filename' => (string) ($ad['filename'] ?? ''),
                'mime' => (string) ($ad['mime'] ?? 'image/png'),
            ];
            if (isset($ad['fileSizeBytes']) && is_numeric($ad['fileSizeBytes'])) {
                $entry['fileSizeBytes'] = (int) $ad['fileSizeBytes'];
            }
            $customAds[] = $entry;
        }
    }
    return [
        'appName' => (string) ($branding['appName'] ?? 'PDFZaf - PDF Tools'),
        'shortName' => (string) ($branding['shortName'] ?? 'PDFZaf'),
        'subtitle' => (string) ($branding['subtitle'] ?? 'PDF Tools'),
        'footerTagline' => (string) ($branding['footerTagline'] ?? ''),
        'footerCopyright' => (string) ($branding['footerCopyright'] ?? ''),
        'pdfProducer' => (string) ($branding['pdfProducer'] ?? 'PDFZaf - PDF Tools'),
        'themeColor' => (string) ($branding['themeColor'] ?? '#4f46e5'),
        'assets' => [
            'logo' => !empty($branding['assets']['logo']),
            'favicon' => !empty($branding['assets']['favicon']),
            'pwa192' => !empty($branding['assets']['pwa192']),
            'pwa512' => !empty($branding['assets']['pwa512']),
        ],
        'enabledMenuTools' => is_array($menuTools) ? $menuTools : [],
        'enabledConvertTabs' => is_array($convertTabs) ? $convertTabs : [],
        'seo' => $seo,
        'ads' => $ads,
        'customAds' => $customAds,
        'updatedAt' => (string) ($branding['updatedAt'] ?? gmdate('c')),
    ];
}

try {
    ensure_dirs($dataDir, $brandingDir, $assetsDir, $customAdsDir);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $branding = read_branding_normalized($dataFile, $defaultFile, $assetsDir);

    $customAdParam = isset($_GET['custom_ad']) ? (string) $_GET['custom_ad'] : '';
    if ($method === 'GET' && $customAdParam !== '') {
        serve_custom_ad($customAdParam, $customAdsDir, $branding);
    }

    $assetParam = isset($_GET['asset']) ? (string) $_GET['asset'] : '';
    if ($method === 'GET' && $assetParam !== '') {
        serve_asset($assetParam, $assetsDir, $branding);
    }

    if ($method === 'GET') {
        header('Content-Type: application/json; charset=utf-8');
        header('X-Content-Type-Options: nosniff');
        echo json_encode(['branding' => public_branding_response($branding)], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($method !== 'POST') {
        http_response_code(405);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'method_not_allowed']);
        exit;
    }

    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');

    $adminKey = load_admin_key($secretFile, $rootDir);
    if ($adminKey === null) {
        http_response_code(503);
        echo json_encode(['error' => 'admin_key_not_configured']);
        exit;
    }

    $contentType = $_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? '';

    // Multipart upload
    if (str_contains(strtolower($contentType), 'multipart/form-data')) {
        if (require_valid_token(null, $_POST, $adminKey) === null) {
            http_response_code(401);
            echo json_encode(['error' => 'unauthorized']);
            exit;
        }

        $uploadAction = isset($_POST['action']) ? (string) $_POST['action'] : 'upload_asset';

        if ($uploadAction === 'upload_custom_ad') {
            if (!isset($_FILES['file'])) {
                http_response_code(400);
                echo json_encode(['error' => 'invalid_upload']);
                exit;
            }
            $customAds = $branding['customAds'] ?? [];
            if (!is_array($customAds)) {
                $customAds = [];
            }
            $upload = $_FILES['file'];
            if (!is_array($upload) || ($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                http_response_code(400);
                echo json_encode(['error' => 'upload_failed']);
                exit;
            }
            $size = (int) ($upload['size'] ?? 0);
            $tmp = (string) ($upload['tmp_name'] ?? '');
            if ($tmp === '' || !is_uploaded_file($tmp) || $size < 1) {
                http_response_code(400);
                echo json_encode(['error' => 'invalid_file']);
                exit;
            }
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->file($tmp) ?: '';
            if (!isset(CUSTOM_AD_MIMES[$mime])) {
                http_response_code(400);
                echo json_encode(['error' => 'invalid_mime', 'mime' => $mime]);
                exit;
            }
            $maxBytes = $mime === 'application/pdf' ? CUSTOM_AD_PDF_MAX_BYTES : CUSTOM_AD_IMAGE_MAX_BYTES;
            if ($size > $maxBytes) {
                http_response_code(400);
                echo json_encode([
                    'error' => 'file_too_large',
                    'maxBytes' => $maxBytes,
                    'type' => $mime === 'application/pdf' ? 'pdf' : 'image',
                ]);
                exit;
            }
            $id = generate_custom_ad_id();
            $ext = CUSTOM_AD_MIMES[$mime];
            $filename = $id . '.' . $ext;
            $dest = $customAdsDir . DIRECTORY_SEPARATOR . $filename;
            if (!move_uploaded_file($tmp, $dest)) {
                http_response_code(500);
                echo json_encode(['error' => 'save_failed']);
                exit;
            }
            @chmod($dest, 0640);
            $placementsRaw = $_POST['placements'] ?? 'sidebar,footer';
            if (is_string($placementsRaw)) {
                $placementsRaw = array_map('trim', explode(',', $placementsRaw));
            }
            $activeFrom = sanitize_ad_date(isset($_POST['activeFrom']) ? (string) $_POST['activeFrom'] : '');
            $activeTo = sanitize_ad_date(isset($_POST['activeTo']) ? (string) $_POST['activeTo'] : '');
            if (!is_custom_ad_date_range_valid($activeFrom, $activeTo)) {
                @unlink($dest);
                http_response_code(400);
                echo json_encode(['error' => 'invalid_schedule']);
                exit;
            }
            $newAd = [
                'id' => $id,
                'label' => sanitize_text((string) ($_POST['label'] ?? 'Banner'), 120),
                'linkUrl' => sanitize_url((string) ($_POST['linkUrl'] ?? '')),
                'openInNewTab' => !isset($_POST['openInNewTab']) || $_POST['openInNewTab'] !== '0',
                'enabled' => true,
                'activeFrom' => $activeFrom,
                'activeTo' => $activeTo,
                'placements' => sanitize_ad_placements($placementsRaw),
                'filename' => $filename,
                'mime' => $mime,
                'fileSizeBytes' => $size,
            ];
            $customAds[] = $newAd;
            $branding['customAds'] = $customAds;
            if (!write_branding($dataFile, $branding)) {
                @unlink($dest);
                http_response_code(500);
                echo json_encode(['error' => 'write_failed']);
                exit;
            }
            echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding_normalized($dataFile, $defaultFile, $assetsDir))], JSON_UNESCAPED_UNICODE);
            exit;
        }

        $assetKey = isset($_POST['asset']) ? (string) $_POST['asset'] : '';
        if (!isset(ASSET_MAP[$assetKey]) || !isset($_FILES['file'])) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_upload']);
            exit;
        }
        $upload = $_FILES['file'];
        if (!is_array($upload) || ($upload['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            http_response_code(400);
            echo json_encode(['error' => 'upload_failed']);
            exit;
        }
        $cfg = ASSET_MAP[$assetKey];
        $size = (int) ($upload['size'] ?? 0);
        if ($size < 1 || $size > $cfg['maxBytes']) {
            http_response_code(400);
            echo json_encode(['error' => 'file_too_large']);
            exit;
        }
        $tmp = (string) ($upload['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_file']);
            exit;
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmp) ?: '';
        if (!in_array($mime, $cfg['mimes'], true)) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_mime', 'mime' => $mime]);
            exit;
        }
        $dest = $assetsDir . DIRECTORY_SEPARATOR . $cfg['file'];
        if (!move_uploaded_file($tmp, $dest)) {
            http_response_code(500);
            echo json_encode(['error' => 'save_failed']);
            exit;
        }
        @chmod($dest, 0640);
        $branding = read_branding($dataFile, $defaultFile);
        sync_branding_asset_flags($branding, $assetsDir);
        $branding['assets'][$assetKey] = true;
        if (!write_branding($dataFile, $branding)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding_normalized($dataFile, $defaultFile, $assetsDir))], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $body = (string) file_get_contents('php://input');
    $input = json_decode($body, true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['error' => 'invalid_json']);
        exit;
    }

    $action = (string) ($input['action'] ?? '');

    if ($action === 'auth') {
        $ip = client_ip();
        if (!check_rate_limit($attemptsFile, $ip)) {
            http_response_code(429);
            echo json_encode(['error' => 'rate_limited']);
            exit;
        }
        $key = (string) ($input['key'] ?? '');
        if ($key === '' || !hash_equals($adminKey, $key)) {
            record_failed_auth($attemptsFile, $ip);
            http_response_code(401);
            echo json_encode(['error' => 'invalid_key']);
            exit;
        }
        echo json_encode([
            'ok' => true,
            'token' => create_token($adminKey),
            'expiresIn' => TOKEN_TTL_SECONDS,
        ], JSON_UNESCAPED_UNICODE);
        exit;
    }

    $token = require_valid_token($input, null, $adminKey);
    if ($token === null) {
        http_response_code(401);
        echo json_encode(['error' => 'unauthorized']);
        exit;
    }

    if ($action === 'reset') {
        $defaults = read_default($defaultFile);
        foreach (ASSET_MAP as $key => $cfg) {
            $path = $assetsDir . DIRECTORY_SEPARATOR . $cfg['file'];
            if (is_file($path)) {
                @unlink($path);
            }
            $defaults['assets'][$key] = false;
        }
        delete_all_custom_ads($customAdsDir, $defaults);
        if (!write_branding($dataFile, $defaults)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding_normalized($dataFile, $defaultFile, $assetsDir))], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'save') {
        $fields = $input['fields'] ?? null;
        if (!is_array($fields)) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_fields']);
            exit;
        }
        $branding['appName'] = sanitize_text((string) ($fields['appName'] ?? $branding['appName']), 120);
        $branding['shortName'] = sanitize_text((string) ($fields['shortName'] ?? $branding['shortName']), 60);
        $branding['subtitle'] = sanitize_text((string) ($fields['subtitle'] ?? $branding['subtitle']), 60);
        $branding['footerTagline'] = sanitize_text((string) ($fields['footerTagline'] ?? $branding['footerTagline']), 200);
        $branding['footerCopyright'] = sanitize_text((string) ($fields['footerCopyright'] ?? $branding['footerCopyright']), 300);
        $branding['pdfProducer'] = sanitize_text((string) ($fields['pdfProducer'] ?? $branding['pdfProducer']), 120);
        $branding['themeColor'] = sanitize_hex_color((string) ($fields['themeColor'] ?? $branding['themeColor']));
        if (array_key_exists('enabledMenuTools', $fields)) {
            $branding['enabledMenuTools'] = sanitize_bool_map(
                is_array($fields['enabledMenuTools']) ? $fields['enabledMenuTools'] : null,
                ALLOWED_MENU_TOOLS
            );
        }
        if (array_key_exists('enabledConvertTabs', $fields)) {
            $branding['enabledConvertTabs'] = sanitize_bool_map(
                is_array($fields['enabledConvertTabs']) ? $fields['enabledConvertTabs'] : null,
                ALLOWED_CONVERT_TABS
            );
        }
        if (array_key_exists('seo', $fields) && is_array($fields['seo'])) {
            $branding['seo'] = sanitize_seo_block(
                $fields['seo'],
                is_array($branding['seo'] ?? null) ? $branding['seo'] : default_seo_block()
            );
        }
        if (array_key_exists('ads', $fields) && is_array($fields['ads'])) {
            $branding['ads'] = sanitize_ads_block(
                $fields['ads'],
                is_array($branding['ads'] ?? null) ? $branding['ads'] : default_ads_block()
            );
        }
        if (array_key_exists('customAds', $fields) && is_array($fields['customAds'])) {
            $existing = is_array($branding['customAds'] ?? null) ? $branding['customAds'] : [];
            $branding['customAds'] = sanitize_custom_ads_list($fields['customAds'], $existing);
        }
        if (!write_branding($dataFile, $branding)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding_normalized($dataFile, $defaultFile, $assetsDir))], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'update_custom_ad') {
        $adInput = $input['ad'] ?? null;
        if (!is_array($adInput) || !isset($adInput['id'])) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_ad']);
            exit;
        }
        $id = sanitize_custom_ad_id((string) $adInput['id']);
        if ($id === '') {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_ad']);
            exit;
        }
        $existing = is_array($branding['customAds'] ?? null) ? $branding['customAds'] : [];
        $found = false;
        foreach ($existing as $idx => $ad) {
            if (is_array($ad) && (string) ($ad['id'] ?? '') === $id) {
                $activeFrom = sanitize_ad_date(
                    array_key_exists('activeFrom', $adInput)
                        ? (string) $adInput['activeFrom']
                        : (string) ($ad['activeFrom'] ?? '')
                );
                $activeTo = sanitize_ad_date(
                    array_key_exists('activeTo', $adInput)
                        ? (string) $adInput['activeTo']
                        : (string) ($ad['activeTo'] ?? '')
                );
                if (!is_custom_ad_date_range_valid($activeFrom, $activeTo)) {
                    http_response_code(400);
                    echo json_encode(['error' => 'invalid_schedule']);
                    exit;
                }
                $existing[$idx] = [
                    'id' => $id,
                    'label' => sanitize_text((string) ($adInput['label'] ?? $ad['label'] ?? 'Banner'), 120),
                    'linkUrl' => sanitize_url((string) ($adInput['linkUrl'] ?? $ad['linkUrl'] ?? '')),
                    'openInNewTab' => array_key_exists('openInNewTab', $adInput) ? (bool) $adInput['openInNewTab'] : (bool) ($ad['openInNewTab'] ?? true),
                    'enabled' => array_key_exists('enabled', $adInput) ? (bool) $adInput['enabled'] : (bool) ($ad['enabled'] ?? true),
                    'activeFrom' => $activeFrom,
                    'activeTo' => $activeTo,
                    'placements' => sanitize_ad_placements($adInput['placements'] ?? $ad['placements'] ?? []),
                    'filename' => (string) ($ad['filename'] ?? $id . '.png'),
                    'mime' => (string) ($ad['mime'] ?? 'image/png'),
                ];
                if (isset($ad['fileSizeBytes']) && is_numeric($ad['fileSizeBytes'])) {
                    $existing[$idx]['fileSizeBytes'] = (int) $ad['fileSizeBytes'];
                }
                $found = true;
                break;
            }
        }
        if (!$found) {
            http_response_code(404);
            echo json_encode(['error' => 'ad_not_found']);
            exit;
        }
        $branding['customAds'] = $existing;
        if (!write_branding($dataFile, $branding)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding_normalized($dataFile, $defaultFile, $assetsDir))], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'remove_custom_ad') {
        $id = sanitize_custom_ad_id((string) ($input['id'] ?? ''));
        if ($id === '') {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_ad']);
            exit;
        }
        $existing = is_array($branding['customAds'] ?? null) ? $branding['customAds'] : [];
        $removed = null;
        $remaining = [];
        foreach ($existing as $ad) {
            if (is_array($ad) && (string) ($ad['id'] ?? '') === $id) {
                $removed = $ad;
                continue;
            }
            $remaining[] = $ad;
        }
        if ($removed === null) {
            http_response_code(404);
            echo json_encode(['error' => 'ad_not_found']);
            exit;
        }
        $filename = (string) ($removed['filename'] ?? '');
        if ($filename !== '' && !str_contains($filename, '..')) {
            $path = $customAdsDir . DIRECTORY_SEPARATOR . $filename;
            if (is_file($path)) {
                @unlink($path);
            }
        }
        $branding['customAds'] = $remaining;
        if (!write_branding($dataFile, $branding)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding_normalized($dataFile, $defaultFile, $assetsDir))], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($action === 'remove_asset') {
        $assetKey = (string) ($input['asset'] ?? '');
        if (!isset(ASSET_MAP[$assetKey])) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_asset']);
            exit;
        }
        $path = $assetsDir . DIRECTORY_SEPARATOR . ASSET_MAP[$assetKey]['file'];
        if (is_file($path)) {
            @unlink($path);
        }
        if (!isset($branding['assets']) || !is_array($branding['assets'])) {
            $branding['assets'] = [];
        }
        $branding['assets'][$assetKey] = false;
        if (!write_branding($dataFile, $branding)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding_normalized($dataFile, $defaultFile, $assetsDir))], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(400);
    echo json_encode(['error' => 'unknown_action']);
} catch (Throwable $e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'server']);
}
