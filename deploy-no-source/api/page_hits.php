<?php
/**
 * Per-PDF-page lifetime view counter. One JSON text file per document (64-char hex id).
 * Uses exclusive file locking for concurrent updates; counts stored as integers (64-bit on 64-bit PHP).
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

$dataDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'page_hits';

function sanitize_doc_id(string $doc): ?string
{
    if (strlen($doc) !== 64) {
        return null;
    }
    if (!ctype_xdigit($doc)) {
        return null;
    }
    return strtolower($doc);
}

function hits_file_path(string $dataDir, string $doc): string
{
    return $dataDir . DIRECTORY_SEPARATOR . $doc . '.txt';
}

function normalize_counts_array(array $raw): array
{
    $out = [];
    foreach ($raw as $k => $v) {
        $key = (string) $k;
        if (!ctype_digit($key)) {
            continue;
        }
        $pageNum = (int) $key;
        if ($pageNum < 1) {
            continue;
        }
        if (is_int($v)) {
            $out[$key] = max(0, $v);
        } elseif (is_string($v) && ctype_digit($v)) {
            $out[$key] = max(0, (int) $v);
        } else {
            $out[$key] = max(0, (int) $v);
        }
    }
    return $out;
}

try {
    if (!is_dir($dataDir)) {
        if (!@mkdir($dataDir, 0750, true) && !is_dir($dataDir)) {
            http_response_code(500);
            echo json_encode(['error' => 'storage_dir']);
            exit;
        }
    }

    if ($method === 'GET') {
        $doc = sanitize_doc_id((string) ($_GET['doc'] ?? ''));
        if ($doc === null) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_doc']);
            exit;
        }

        $n = (int) ($_GET['n'] ?? 0);
        if ($n < 1 || $n > 100000) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_n']);
            exit;
        }

        $path = hits_file_path($dataDir, $doc);

        $counts = [];
        if (is_file($path)) {
            $raw = @file_get_contents($path);
            if ($raw !== false && $raw !== '') {
                $dec = json_decode($raw, true);
                if (is_array($dec)) {
                    $counts = normalize_counts_array($dec);
                }
            }
        }

        $out = [];
        for ($i = 1; $i <= $n; $i++) {
            $k = (string) $i;
            $v = $counts[$k] ?? 0;
            $out[$k] = (string) max(0, (int) $v);
        }

        echo json_encode(['counts' => $out], JSON_UNESCAPED_UNICODE);
        exit;
    }

    if ($method === 'POST') {
        $body = (string) file_get_contents('php://input');
        $input = json_decode($body, true);
        if (!is_array($input)) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_json']);
            exit;
        }

        $doc = sanitize_doc_id((string) ($input['doc'] ?? ''));
        $page = (int) ($input['page'] ?? 0);
        if ($doc === null || $page < 1 || $page > 100000) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_params']);
            exit;
        }

        $path = hits_file_path($dataDir, $doc);

        $fp = @fopen($path, 'c+b');
        if ($fp === false) {
            http_response_code(500);
            echo json_encode(['error' => 'storage_open']);
            exit;
        }

        if (!flock($fp, LOCK_EX)) {
            fclose($fp);
            http_response_code(503);
            echo json_encode(['error' => 'busy']);
            exit;
        }

        try {
            rewind($fp);
            $stat = fstat($fp);
            $size = isset($stat['size']) ? (int) $stat['size'] : 0;

            $raw = $size > 0 ? (string) stream_get_contents($fp) : '';
            $counts = [];
            if ($raw !== '') {
                $dec = json_decode($raw, true);
                if (is_array($dec)) {
                    $counts = normalize_counts_array($dec);
                }
            }

            $key = (string) $page;
            $cur = (int) ($counts[$key] ?? 0);
            if ($cur < 0) {
                $cur = 0;
            }
            $counts[$key] = $cur >= PHP_INT_MAX ? PHP_INT_MAX : $cur + 1;
            $cur = (int) $counts[$key];

            ftruncate($fp, 0);
            rewind($fp);
            $written = fwrite($fp, json_encode($counts, JSON_UNESCAPED_UNICODE));
            if ($written === false) {
                throw new RuntimeException('write');
            }
            fflush($fp);

            echo json_encode(['ok' => true, 'count' => (string) $cur], JSON_UNESCAPED_UNICODE);
        } finally {
            flock($fp, LOCK_UN);
            fclose($fp);
        }
        exit;
    }

    http_response_code(405);
    echo json_encode(['error' => 'method_not_allowed']);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['error' => 'server']);
}
