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
 * GET  /api/branding.php              — public branding JSON
 * GET  /api/branding.php?asset=logo   — serve uploaded asset
 * POST /api/branding.php              — auth, save, reset, upload (Bearer token)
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

function ensure_dirs(string $dataDir, string $brandingDir, string $assetsDir): void
{
    foreach ([$dataDir, $brandingDir, $assetsDir] as $dir) {
        if (!is_dir($dir)) {
            if (!@mkdir($dir, 0750, true) && !is_dir($dir)) {
                throw new RuntimeException('storage_dir');
            }
        }
    }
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
            'updatedAt' => gmdate('c'),
        ];
    }
    $raw = @file_get_contents($defaultFile);
    $dec = is_string($raw) ? json_decode($raw, true) : null;
    return is_array($dec) ? $dec : [];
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
    return is_array($dec) ? $dec : read_default($defaultFile);
}

function write_branding(string $dataFile, array $data): bool
{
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

const ALLOWED_MENU_TOOLS = [
    'VIEW', 'ANNOTATE', 'MERGE', 'SPLIT', 'REORGANIZE', 'ROTATE',
    'COMPRESS', 'REPAIR', 'WATERMARK', 'NUMBER_PAGES', 'METADATA',
    'SIGN', 'CONVERT', 'IMAGE_CONVERTER', 'FORM_FILLER', 'ENCRYPT',
    'HASH', 'STEGANOGRAPHY', 'OCR', 'HELP', 'ABOUT', 'GUIDES',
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
    $assets = $branding['assets'] ?? [];
    if (empty($assets[$assetKey])) {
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
        'updatedAt' => (string) ($branding['updatedAt'] ?? gmdate('c')),
    ];
}

try {
    ensure_dirs($dataDir, $brandingDir, $assetsDir);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    $branding = read_branding($dataFile, $defaultFile);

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
        if (!isset($branding['assets']) || !is_array($branding['assets'])) {
            $branding['assets'] = [];
        }
        $branding['assets'][$assetKey] = true;
        if (!write_branding($dataFile, $branding)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding($dataFile, $defaultFile))], JSON_UNESCAPED_UNICODE);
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
        if (!write_branding($dataFile, $defaults)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding($dataFile, $defaultFile))], JSON_UNESCAPED_UNICODE);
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
        if (!write_branding($dataFile, $branding)) {
            http_response_code(500);
            echo json_encode(['error' => 'write_failed']);
            exit;
        }
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding($dataFile, $defaultFile))], JSON_UNESCAPED_UNICODE);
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
        echo json_encode(['ok' => true, 'branding' => public_branding_response(read_branding($dataFile, $defaultFile))], JSON_UNESCAPED_UNICODE);
        exit;
    }

    http_response_code(400);
    echo json_encode(['error' => 'unknown_action']);
} catch (Throwable $e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'server']);
}
