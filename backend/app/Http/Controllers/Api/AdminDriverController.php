<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Driver;
use App\Models\DriverAssignment;
use App\Models\DriverFaceVerification;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Role;
use App\Models\User;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AdminDriverController extends Controller
{
    public function index()
    {
        JaskarHelper::expireStaleDriverAssignments();
        $drivers = Driver::with(['user', 'latestLocation', 'currentOrder'])
            ->orderByDesc('is_online')
            ->orderByDesc('is_willing')
            ->orderBy('full_name')
            ->get()
            ->map(fn ($d) => JaskarHelper::hydrateDriver($d))
            ->values();

        return response()->json([
            'drivers' => $drivers,
            'summary' => [
                'total' => $drivers->count(),
                'active' => $drivers->where('isActive', true)->count(),
                'online' => $drivers->where('isOnline', true)->count(),
                'willing' => $drivers->where('isWilling', true)->count(),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $username = strtolower(trim((string) $request->input('username', '')));
        $password = (string) $request->input('password', '');
        $fullName = trim((string) $request->input('fullName', ''));
        $waRaw = (string) $request->input('waNumber', '');
        $wa = JaskarHelper::normalizeIndonesianWa($waRaw);

        if (strlen($username) < 3 || strlen($password) < 6 || $fullName === '') {
            return response()->json(['error' => 'Username (min 3 karakter), password (min 6 karakter), dan nama lengkap wajib diisi.'], 422);
        }
        if (!JaskarHelper::isValidIndonesianWa($wa)) {
            return response()->json(['error' => 'Nomor WhatsApp driver tidak valid (format Indonesia, contoh 0812... / 62812...).'], 422);
        }
        if (User::where('username', $username)->exists()) {
            return response()->json(['error' => "Username '{$username}' sudah digunakan."], 409);
        }

        $driver = DB::transaction(function () use ($username, $password, $fullName, $wa, $request) {
            $roleId = Role::firstOrCreate(
                ['name' => 'driver'],
                ['label' => 'JASKAR Driver', 'description' => 'Mitra pengemudi ojek JASA KARTA']
            )->id;

            $user = User::create([
                'legacy_id' => 'drv-' . Str::random(8),
                'username' => $username,
                'name' => $fullName,
                'display_name' => $fullName,
                'email' => "{$username}@driver.jaskar.local",
                'password' => Hash::make($password),
                'role_id' => $roleId,
                'role' => 'driver',
                'phone' => $wa,
                'wa_number' => $wa,
                'unit' => trim((string) $request->input('vehicleType', 'Motor')),
                'specialty' => trim((string) $request->input('vehicleBrand', '')),
                'village' => 'Kecamatan Cikancung',
                'avatar_url' => (string) $request->input('avatarUrl', ''),
                'status_avail' => 'offline',
                'available' => true,
            ]);

            return Driver::create([
                'user_id' => $user->id,
                'full_name' => $fullName,
                'wa_number' => $wa,
                'avatar_url' => (string) $request->input('avatarUrl', ''),
                'vehicle_type' => trim((string) $request->input('vehicleType', 'Motor')) ?: 'Motor',
                'vehicle_brand' => trim((string) $request->input('vehicleBrand', '')),
                'plate_number' => strtoupper(trim((string) $request->input('plateNumber', ''))),
                'is_active' => true,
                'is_online' => false,
                'is_willing' => false,
            ]);
        });

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'TAMBAH_DRIVER',
            '',
            "Menambahkan driver baru: {$driver->full_name} ({$driver->plate_number})",
            $request->ip()
        );

        return response()->json(['ok' => true, 'driver' => JaskarHelper::hydrateDriver($driver)], 201);
    }

    public function update(Request $request, int $id)
    {
        $driver = Driver::with('user')->find($id);
        if (!$driver) {
            return response()->json(['error' => 'Driver tidak ditemukan.'], 404);
        }

        if ($request->filled('fullName')) {
            $driver->full_name = trim((string) $request->input('fullName'));
            if ($driver->user) {
                $driver->user->display_name = $driver->full_name;
                $driver->user->name = $driver->full_name;
            }
        }
        if ($request->filled('waNumber')) {
            $wa = JaskarHelper::normalizeIndonesianWa((string) $request->input('waNumber'));
            if (!JaskarHelper::isValidIndonesianWa($wa)) {
                return response()->json(['error' => 'Nomor WhatsApp driver tidak valid.'], 422);
            }
            $driver->wa_number = $wa;
            if ($driver->user) {
                $driver->user->wa_number = $wa;
                $driver->user->phone = $wa;
            }
        }
        if ($request->filled('vehicleType')) {
            $driver->vehicle_type = trim((string) $request->input('vehicleType'));
        }
        if ($request->has('vehicleBrand')) {
            $driver->vehicle_brand = trim((string) $request->input('vehicleBrand', ''));
        }
        if ($request->has('plateNumber')) {
            $driver->plate_number = strtoupper(trim((string) $request->input('plateNumber', '')));
        }
        if ($request->has('avatarUrl')) {
            $driver->avatar_url = (string) $request->input('avatarUrl', '');
            if ($driver->user) {
                $driver->user->avatar_url = $driver->avatar_url;
            }
        }
        if ($request->has('isActive')) {
            $wasActive = (bool) $driver->is_active;
            $active = (bool) $request->input('isActive');
            $driver->is_active = $active;
            if (!$active) {
                $driver->is_online = false;
                $driver->is_willing = false;
            } elseif (!$wasActive && $active) {
                // Special condition: require face re-verification after account reactivation
                $driver->verification_status = 'pending';
                $driver->remaining_orders = 0;
                $driver->next_verification_required = true;
            }
            if ($driver->user) {
                $driver->user->available = $active;
            }
        }
        if ($request->filled('password') && strlen((string) $request->input('password')) >= 6 && $driver->user) {
            $driver->user->password = Hash::make((string) $request->input('password'));
        }

        $driver->save();
        if ($driver->user) {
            $driver->user->save();
        }

        return response()->json(['ok' => true, 'driver' => JaskarHelper::hydrateDriver($driver)]);
    }

    public function resetVerification(Request $request, int $id)
    {
        $driver = Driver::find($id);
        if (!$driver) {
            return response()->json(['error' => 'Driver tidak ditemukan.'], 404);
        }

        $driver->update([
            'verification_status' => 'pending',
            'accepted_orders_count' => 0,
            'remaining_orders' => 0,
            'next_verification_required' => true,
        ]);

        DriverFaceVerification::create([
            'driver_id' => $driver->id,
            'session_id' => 'fv-rst-' . Str::random(12),
            'status' => 'reset',
            'ip_address' => $request->ip(),
            'verified_by_admin_id' => $request->user()->id,
            'notes' => trim((string) $request->input('reason', 'Reset keamanan akun oleh Admin.')),
            'verified_at' => now(),
        ]);

        return response()->json(['ok' => true, 'driver' => JaskarHelper::hydrateDriver($driver)]);
    }

    public function manualVerify(Request $request, int $id)
    {
        $driver = Driver::find($id);
        if (!$driver) {
            return response()->json(['error' => 'Driver tidak ditemukan.'], 404);
        }

        $sessionId = 'fv-adm-' . Str::random(12);
        $driver->update([
            'verification_status' => 'verified',
            'verification_session_id' => $sessionId,
            'verification_timestamp' => now(),
            'last_verification_at' => now(),
            'accepted_orders_count' => 0,
            'verification_limit' => 3,
            'remaining_orders' => 3,
            'next_verification_required' => false,
            'biometric_consent' => true,
        ]);

        DriverFaceVerification::create([
            'driver_id' => $driver->id,
            'session_id' => $sessionId,
            'status' => 'admin_override',
            'liveness_score' => 1.0,
            'match_score' => 1.0,
            'ip_address' => $request->ip(),
            'verified_by_admin_id' => $request->user()->id,
            'notes' => trim((string) $request->input('notes', 'Verifikasi alternatif oleh Admin.')),
            'verified_at' => now(),
        ]);

        return response()->json(['ok' => true, 'driver' => JaskarHelper::hydrateDriver($driver)]);
    }

    public function history(int $id)
    {
        $driver = Driver::find($id);
        if (!$driver) {
            return response()->json(['error' => 'Driver tidak ditemukan.'], 404);
        }

        $rows = DriverAssignment::with('order')
            ->where('driver_id', $driver->id)
            ->orderByDesc('id')
            ->limit(50)
            ->get()
            ->map(fn ($a) => [
                'id' => $a->id,
                'ticketCode' => $a->order?->ticket_code ?? '',
                'serviceName' => $a->order?->service_name ?? '',
                'customerName' => $a->order?->customer_name ?? '',
                'pickupAddress' => $a->order?->formatted_address ?: ($a->order?->address ?? ''),
                'destination' => $a->order?->destination ?? '',
                'mode' => $a->assignment_mode,
                'distanceLabel' => JaskarHelper::formatDistanceLabel($a->distance_meters),
                'estimatedFare' => (int) ($a->estimated_fare ?: ($a->order?->quoted_price ?? 0)),
                'status' => $a->status,
                'rejectionReason' => $a->rejection_reason ?? '',
                'offeredAt' => $a->offered_at?->toIso8601String(),
                'completedAt' => $a->completed_at?->toIso8601String(),
            ]);

        return response()->json($rows);
    }

    public function candidates(int $orderId)
    {
        JaskarHelper::expireStaleDriverAssignments();
        $order = Order::find($orderId);
        if (!$order) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.'], 404);
        }

        $targetLat = $order->latitude ?? $order->pickup_lat;
        $targetLng = $order->longitude ?? $order->pickup_lng;

        $all = Driver::with(['user', 'latestLocation', 'currentOrder'])
            ->get()
            ->map(fn ($d) => JaskarHelper::hydrateDriver(
                $d,
                $targetLat !== null ? (float) $targetLat : null,
                $targetLng !== null ? (float) $targetLng : null
            ));

        $nearest = $all->sortBy(function ($d) {
            return $d['distanceMeters'] !== null ? $d['distanceMeters'] : PHP_INT_MAX;
        })->values();

        $willing = $all->filter(fn ($d) => $d['isWilling'] === true)
            ->sortBy(function ($d) {
                $eligPenalty = $d['eligible'] ? 0 : 100000000;
                $dist = $d['distanceMeters'] !== null ? $d['distanceMeters'] : 99999999;
                return $eligPenalty + $dist;
            })->values();

        return response()->json([
            'order' => JaskarHelper::hydrateOrder($order),
            'nearest' => $nearest,
            'willing' => $willing,
        ]);
    }

    public function assignDriver(Request $request, int $orderId)
    {
        $driverId = (int) $request->input('driverId', 0);
        $mode = in_array($request->input('mode'), ['nearest', 'willing'], true)
            ? (string) $request->input('mode')
            : 'nearest';
        $estimatedFare = max(0, (int) $request->input('estimatedFare', 0));
        $replaceDriver = (bool) $request->input('replaceDriver', false);

        if ($driverId <= 0) {
            return response()->json(['error' => 'Pilih driver terlebih dahulu.'], 422);
        }

        $admin = $request->user();
        $result = DB::transaction(function () use ($orderId, $driverId, $mode, $estimatedFare, $replaceDriver, $admin) {
            $order = Order::where('id', $orderId)->lockForUpdate()->first();
            if (!$order) {
                return ['error' => 'Pesanan tidak ditemukan.', 'code' => 404];
            }
            if (in_array($order->status, ['Selesai', 'Dibatalkan'], true)) {
                return ['error' => 'Pesanan sudah selesai atau dibatalkan.', 'code' => 409];
            }
            if ($order->assigned_driver_id !== null && !$replaceDriver) {
                return ['error' => 'Pesanan sudah ditangani oleh driver lain. Aktifkan opsi ganti driver jika ingin mengalihkan.', 'code' => 409];
            }

            $driver = Driver::with('latestLocation')->where('id', $driverId)->lockForUpdate()->first();
            if (!$driver) {
                return ['error' => 'Driver tidak ditemukan.', 'code' => 404];
            }
            if (!$driver->is_active) {
                return ['error' => 'Akun driver sedang nonaktif.', 'code' => 422];
            }

            // If replacing an existing driver before completion, release previous driver
            if ($order->assigned_driver_id !== null && $replaceDriver && (int) $order->assigned_driver_id !== (int) $driver->id) {
                Driver::where('id', $order->assigned_driver_id)->update(['current_order_id' => null]);
                DriverAssignment::where('order_id', $order->id)
                    ->whereIn('status', ['accepted', 'in_progress'])
                    ->update(['status' => 'cancelled']);
                $order->update(['assigned_driver_id' => null]);
            }

            // Cancel any stale pending offers for this order
            DriverAssignment::where('order_id', $order->id)
                ->where('status', 'pending')
                ->update(['status' => 'cancelled']);

            $oLat = $order->latitude ?? $order->pickup_lat;
            $oLng = $order->longitude ?? $order->pickup_lng;
            $dLoc = $driver->latestLocation;
            $dist = ($oLat !== null && $oLng !== null && $dLoc)
                ? JaskarHelper::haversineMeters((float) $oLat, (float) $oLng, (float) $dLoc->latitude, (float) $dLoc->longitude)
                : null;

            $fare = $estimatedFare > 0 ? $estimatedFare : (int) $order->quoted_price;

            $asg = DriverAssignment::create([
                'order_id' => $order->id,
                'driver_id' => $driver->id,
                'assigned_by_user_id' => $admin->id,
                'assignment_mode' => $mode,
                'distance_meters' => $dist,
                'estimated_fare' => $fare,
                'status' => 'pending',
                'offered_at' => now(),
                'expires_at' => now()->addMinutes(5),
            ]);

            if ($fare > 0 && $order->quoted_price !== $fare) {
                $order->quoted_price = $fare;
            }
            $order->driver_status = "Menunggu Respon {$driver->full_name}";
            $order->save();

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => $order->status,
                'note' => "Admin menawarkan tugas ke driver {$driver->full_name} (Mode: " . ($mode === 'willing' ? 'Driver Bersedia' : 'Driver Terdekat') . "). Menunggu driver menekan TERIMA.",
                'actor_name' => $admin->display_name,
                'created_at' => now(),
            ]);

            JaskarHelper::addNotification(
                "Penawaran Tugas Driver ({$order->ticket_code})",
                "Menunggu {$driver->full_name} menerima atau menolak pesanan {$order->ticket_code}.",
                'pesanan',
                $order->ticket_code
            );

            return [
                'ok' => true,
                'assignment' => $asg,
                'order' => JaskarHelper::hydrateOrder($order),
            ];
        });

        if (isset($result['error'])) {
            return response()->json(['error' => $result['error']], $result['code']);
        }
        return response()->json($result, 201);
    }
}

