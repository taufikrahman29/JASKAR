<?php

require __DIR__ . '/../vendor/autoload.php';

$app = require __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
$kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);

$passed = 0;
$failed = 0;

function apiCall($kernel, string $method, string $uri, array $data = [], string $token = '', array $headers = []): array
{
    global $app;
    $app['auth']->forgetGuards();
    $server = ['HTTP_ACCEPT' => 'application/json'];
    if ($token !== '') {
        $server['HTTP_AUTHORIZATION'] = 'Bearer ' . $token;
    }
    foreach ($headers as $k => $v) {
        $server['HTTP_' . strtoupper(str_replace('-', '_', $k))] = $v;
    }
    $req = Illuminate\Http\Request::create($uri, $method, $data, [], [], $server);
    $res = $kernel->handle($req);
    $json = json_decode($res->getContent(), true) ?? [];
    return ['status' => $res->getStatusCode(), 'json' => $json];
}

function assertTrue(bool $cond, string $label)
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "[PASS] {$label}\n";
    } else {
        $failed++;
        echo "[FAIL] {$label}\n";
    }
}

// 1. Public & Health
$r = apiCall($kernel, 'GET', '/api/health');
assertTrue($r['status'] === 200 && ($r['json']['ok'] ?? false) === true, 'GET /api/health returns 200');

$r = apiCall($kernel, 'GET', '/api/public-config');
assertTrue($r['status'] === 200 && ($r['json']['officialAdminWa'] ?? '') === '6285199324870', 'GET /api/public-config returns Official WA 6285199324870');

// 2. Auth & RBAC
$admLogin = apiCall($kernel, 'POST', '/api/auth/login', ['username' => 'kartacikancung26', 'password' => 'Ketuajaskar']);
assertTrue($admLogin['status'] === 200 && !empty($admLogin['json']['token']), 'Admin login succeeds');
$admToken = $admLogin['json']['token'] ?? '';

$drvLogin = apiCall($kernel, 'POST', '/api/auth/login', ['username' => 'Drivercikancung1', 'password' => 'Drivercikancung1', 'deviceFingerprint' => 'suite-dev-1']);
assertTrue($drvLogin['status'] === 200 && ($drvLogin['json']['user']['role'] ?? '') === 'driver', 'Driver login succeeds');
$drvToken = $drvLogin['json']['token'] ?? '';

$rbac = apiCall($kernel, 'GET', '/api/admin/drivers', [], $drvToken);
assertTrue($rbac['status'] === 403, 'Driver blocked from Admin endpoint (403)');

// 3. GPS Validation on Orders
$badOrd = apiCall($kernel, 'POST', '/api/orders', [
    'customerName' => 'Test', 'customerWa' => '081234567890', 'category' => 'Transportasi',
    'packageLabel' => 'Ojek', 'address' => 'Cikancung', 'scheduleDate' => '2026-12-23', 'scheduleTime' => '10:00', 'description' => 'Test'
]);
assertTrue($badOrd['status'] === 422, 'Order without GPS coordinates rejected (422)');

// 4. Face Verification 1:3 Cycle + Assignment + Trip Flow
apiCall($kernel, 'POST', '/api/driver/location', ['latitude' => -7.0168, 'longitude' => 107.8334, 'accuracy' => 8], $drvToken);
apiCall($kernel, 'PATCH', '/api/driver/status', ['isOnline' => true, 'isWilling' => true], $drvToken);

$drvModel = App\Models\Driver::whereHas('user', fn ($q) => $q->where('username', 'drivercikancung1'))->first();

$createAndAssign = function (int $i) use ($kernel, $admToken, $drvModel) {
    $o = apiCall($kernel, 'POST', '/api/orders', [
        'customerName' => "Suite Warga $i", 'customerWa' => '081234567890', 'serviceId' => 'srv-ojek', 'serviceName' => 'Ojek Lokal',
        'category' => 'Transportasi', 'packageId' => 'pkt-1', 'packageLabel' => 'Ojek', 'village' => 'Desa Cikancung',
        'address' => 'Alun-Alun', 'destination' => 'Pasar', 'latitude' => -7.0167, 'longitude' => 107.8333, 'accuracy' => 8,
        'scheduleDate' => '2026-12-23', 'scheduleTime' => '10:00', 'description' => "Order #$i"
    ]);
    $a = apiCall($kernel, 'POST', "/api/admin/orders/{$o['json']['id']}/assign-driver", ['driverId' => $drvModel->id, 'mode' => 'nearest', 'estimatedFare' => 12000], $admToken);
    if (empty($a['json']['assignment'])) {
        echo "Assign failed ({$a['status']}): " . json_encode($a['json']) . "\n";
        exit(1);
    }
    return ['orderId' => $o['json']['id'], 'asgId' => $a['json']['assignment']['id']];
};

$o1 = $createAndAssign(1);
$unver = apiCall($kernel, 'POST', "/api/driver/assignments/{$o1['asgId']}/respond", ['action' => 'accept'], $drvToken);
assertTrue($unver['status'] === 403, 'Unverified driver blocked from accepting order (403)');

$fv = apiCall($kernel, 'POST', '/api/driver/face-verify', [
    'consentAccepted' => true, 'livenessScore' => 0.92, 'matchScore' => 0.91,
    'challenges' => ['face_detected', 'liveness_motion'], 'frameSignature' => 'suite-sig-1', 'deviceFingerprint' => 'suite-dev-1'
], $drvToken);
assertTrue($fv['status'] === 200 && ($fv['json']['driver']['faceVerification']['remainingOrders'] ?? 0) === 3, 'Face verification grants 3-order quota');

foreach ([$o1, $createAndAssign(2), $createAndAssign(3)] as $idx => $item) {
    $acc = apiCall($kernel, 'POST', "/api/driver/assignments/{$item['asgId']}/respond", ['action' => 'accept'], $drvToken);
    assertTrue($acc['status'] === 200, 'Driver accepts order #' . ($idx + 1));
    $fin = apiCall($kernel, 'PATCH', "/api/driver/orders/{$item['orderId']}/trip-status", ['status' => 'Selesai'], $drvToken);
    assertTrue($fin['status'] === 200 && ($fin['json']['order']['status'] ?? '') === 'Selesai', 'Driver completes order #' . ($idx + 1));
}

$o4 = $createAndAssign(4);
$blocked4 = apiCall($kernel, 'POST', "/api/driver/assignments/{$o4['asgId']}/respond", ['action' => 'accept'], $drvToken);
assertTrue($blocked4['status'] === 403, '4th order blocked after 3/3 quota exhausted (403)');

// 5. New device detection forces re-verification
$fv2 = apiCall($kernel, 'POST', '/api/driver/face-verify', [
    'consentAccepted' => true, 'livenessScore' => 0.94, 'matchScore' => 0.95,
    'challenges' => ['face_detected', 'liveness_motion'], 'frameSignature' => 'suite-sig-1', 'deviceFingerprint' => 'suite-dev-1'
], $drvToken);
assertTrue(($fv2['json']['driver']['faceVerification']['remainingOrders'] ?? 0) === 3, 'Re-verification resets quota to 3');

$newDev = apiCall($kernel, 'POST', '/api/auth/login', ['username' => 'Drivercikancung1', 'password' => 'Drivercikancung1', 'deviceFingerprint' => 'suite-dev-NEW']);
$ddNew = apiCall($kernel, 'GET', '/api/driver/dashboard', [], $newDev['json']['token'] ?? '');
assertTrue(($ddNew['json']['driver']['faceVerification']['nextVerificationRequired'] ?? false) === true, 'New device login requires face re-verification');

echo "\nSUMMARY: {$passed} passed, {$failed} failed\n";
exit($failed > 0 ? 1 : 0);
