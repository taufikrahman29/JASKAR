<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Role;
use App\Models\User;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function login(Request $request)
    {
        $username = strtolower(trim((string) $request->input('username', '')));
        $password = (string) $request->input('password', '');

        if ($username === '' || $password === '') {
            return response()->json(['error' => 'ID Admin / Username dan password wajib diisi.'], 400);
        }

        $user = User::where('username', $username)->first();
        if (!$user || !Hash::check($password, $user->password)) {
            return response()->json(['error' => 'ID atau password salah.'], 401);
        }

        $token = $user->createToken('jaskar-auth-token')->plainTextToken;

        // Special condition: require face re-verification if driver logs in from a new device
        if ($user->role === 'driver') {
            $fp = substr(trim((string) ($request->input('deviceFingerprint') ?: $request->header('X-Device-Fingerprint', ''))), 0, 128);
            $drv = $user->driverProfile;
            if ($drv && $fp !== '' && $drv->last_device_fingerprint && $drv->last_device_fingerprint !== $fp) {
                $drv->update([
                    'verification_status' => 'pending',
                    'remaining_orders' => 0,
                    'next_verification_required' => true,
                ]);
                JaskarHelper::logActivity(
                    $user->legacy_id ?: (string) $user->id,
                    $user->display_name,
                    'DETEKSI_PERANGKAT_BARU',
                    '',
                    'Driver login dari perangkat baru — verifikasi wajah ulang diwajibkan.',
                    $request->ip()
                );
            }
        }

        JaskarHelper::logActivity(
            $user->legacy_id ?: (string) $user->id,
            $user->display_name,
            'LOGIN',
            '',
            "Login sebagai {$user->role}",
            $request->ip()
        );

        return response()->json([
            'token' => $token,
            'user' => $user->toFrontendArray(),
        ]);
    }

    public function register(Request $request)
    {
        $validated = $request->validate([
            'username' => 'required|string|min:3|max:60|unique:users,username',
            'password' => 'required|string|min:6',
            'display_name' => 'required|string|max:120',
            'phone' => 'required|string|min:10|max:20',
            'village' => 'nullable|string|max:120',
            'address' => 'nullable|string|max:500',
        ]);

        $digits = preg_replace('/\D/', '', $validated['phone']);
        $waNumber = str_starts_with($digits, '62') ? $digits : (str_starts_with($digits, '0') ? '62' . substr($digits, 1) : '62' . $digits);
        $customerRoleId = Role::where('name', 'customer')->value('id');

        $user = User::create([
            'legacy_id' => 'cust-' . Str::random(8),
            'username' => strtolower(trim($validated['username'])),
            'name' => trim($validated['display_name']),
            'display_name' => trim($validated['display_name']),
            'email' => strtolower(trim($validated['username'])) . '@jaskar.local',
            'password' => Hash::make($validated['password']),
            'role_id' => $customerRoleId,
            'role' => 'customer',
            'phone' => trim($validated['phone']),
            'wa_number' => $waNumber,
            'village' => $validated['village'] ?? 'Kecamatan Cikancung',
            'address' => $validated['address'] ?? '',
            'status_avail' => 'siap',
            'available' => true,
        ]);

        $token = $user->createToken('jaskar-auth-token')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->toFrontendArray(),
        ], 201);
    }

    public function logout(Request $request)
    {
        $user = $request->user('sanctum');
        if ($user && $user->currentAccessToken()) {
            $user->currentAccessToken()->delete();
        }
        return response()->json(['ok' => true]);
    }

    public function me(Request $request)
    {
        $user = $request->user('sanctum');
        return response()->json([
            'user' => $user ? $user->toFrontendArray() : null,
        ]);
    }

    public function updateProfile(Request $request)
    {
        $user = $request->user();
        $data = $request->validate([
            'display_name' => 'sometimes|string|max:150',
            'phone' => 'sometimes|string|max:30',
            'village' => 'sometimes|string|max:120',
            'address' => 'sometimes|nullable|string|max:500',
        ]);

        if (isset($data['display_name'])) {
            $user->display_name = trim($data['display_name']);
            $user->name = $user->display_name;
        }
        if (isset($data['phone'])) {
            $user->phone = trim($data['phone']);
            $digits = preg_replace('/\D/', '', $user->phone);
            $user->wa_number = str_starts_with($digits, '62') ? $digits : (str_starts_with($digits, '0') ? '62' . substr($digits, 1) : '62' . $digits);
        }
        if (isset($data['village'])) {
            $user->village = trim($data['village']);
        }
        if (array_key_exists('address', $data)) {
            $user->address = $data['address'];
        }
        $user->save();

        return response()->json(['ok' => true, 'user' => $user->toFrontendArray()]);
    }

    public function myOrders(Request $request)
    {
        $user = $request->user();
        $orders = Order::where('user_id', $user->id)
            ->orWhere('customer_wa', $user->phone)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($o) => JaskarHelper::hydrateOrder($o, JaskarHelper::isAdminRole($user)));

        return response()->json($orders);
    }
}

