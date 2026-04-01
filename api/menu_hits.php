<?php
/**
 * Lifetime open counts per app menu / tool id (e.g. VIEW, MERGE).
 * Stored as JSON text: data/menu_hits.json
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

$dataFile = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data' . DIRECTORY_SEPARATOR . 'menu_hits.json';

function sanitize_tool(string $tool): ?string
{
    if (strlen($tool) < 1 || strlen($tool) > 48) {
        return null;
    }
    if (!preg_match('/^[A-Z][A-Z0-9_]*$/', $tool)) {
        return null;
    }
    return $tool;
}

function read_hits(string $path): array
{
    if (!is_file($path)) {
        return [];
    }
    $raw = @file_get_contents($path);
    if ($raw === false || $raw === '') {
        return [];
    }
    $dec = json_decode($raw, true);
    if (!is_array($dec)) {
        return [];
    }
    $out = [];
    foreach ($dec as $k => $v) {
        $sk = sanitize_tool((string) $k);
        if ($sk === null) {
            continue;
        }
        if (is_int($v)) {
            $out[$sk] = max(0, $v);
        } elseif (is_string($v) && ctype_digit($v)) {
            $out[$sk] = max(0, (int) $v);
        } else {
            $out[$sk] = max(0, (int) $v);
        }
    }
    return $out;
}

try {
    $dataDir = dirname($dataFile);
    if (!is_dir($dataDir)) {
        if (!@mkdir($dataDir, 0750, true) && !is_dir($dataDir)) {
            http_response_code(500);
            echo json_encode(['error' => 'storage_dir']);
            exit;
        }
    }

    if ($method === 'GET') {
        $hits = read_hits($dataFile);
        $out = [];
        foreach ($hits as $k => $v) {
            $out[$k] = (string) max(0, (int) $v);
        }
        echo json_encode(['hits' => (object) $out], JSON_UNESCAPED_UNICODE);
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

        $tool = sanitize_tool((string) ($input['tool'] ?? ''));
        if ($tool === null) {
            http_response_code(400);
            echo json_encode(['error' => 'invalid_tool']);
            exit;
        }

        $fp = @fopen($dataFile, 'c+b');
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
            $hits = [];
            if ($raw !== '') {
                $dec = json_decode($raw, true);
                if (is_array($dec)) {
                    foreach ($dec as $k => $v) {
                        $sk = sanitize_tool((string) $k);
                        if ($sk !== null) {
                            $hits[$sk] = max(0, (int) $v);
                        }
                    }
                }
            }

            $cur = (int) ($hits[$tool] ?? 0);
            if ($cur < 0) {
                $cur = 0;
            }
            $hits[$tool] = $cur >= PHP_INT_MAX ? PHP_INT_MAX : $cur + 1;
            $newVal = (int) $hits[$tool];

            ftruncate($fp, 0);
            rewind($fp);
            $written = fwrite($fp, json_encode($hits, JSON_UNESCAPED_UNICODE));
            if ($written === false) {
                throw new RuntimeException('write');
            }
            fflush($fp);

            echo json_encode(['ok' => true, 'count' => (string) $newVal], JSON_UNESCAPED_UNICODE);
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
