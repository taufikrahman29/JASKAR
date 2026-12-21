<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\ApplicationSetting;
use App\Models\CustomRequest;
use App\Models\MemberProfile;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderAssignment;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\PpobTransaction;
use App\Models\Review;
use App\Models\Role;
use App\Models\Service;
use App\Models\ServiceCategory;
use App\Models\ServiceRating;
use App\Models\User;
use App\Models\WillingnessRequest;
use App\Support\JaskarCatalog;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AdminController extends Controller
{
    public function dashboard(Request $request)
    {
        $orderQuery = Order::query()->orderByDesc('id');
        if ($request->filled('status') && $request->query('status') !== 'Semua') {
            $orderQuery->where('status', $request->query('status'));
        }
        if ($request->filled('ticket')) {
            $needle = strtolower(trim((string) $request->query('ticket')));
            $orderQuery->whereRaw('LOWER(ticket_code) LIKE ?', ["%{$needle}%"]);
        }
        if ($request->filled('date')) {
            $orderQuery->where('schedule_date', $request->query('date'));
        }

        $allOrders = Order::all();
        $filteredOrders = $orderQuery->get()->map(fn ($o) => JaskarHelper::hydrateOrder($o, true));

        $allMembers = User::where('role', 'member')->orderBy('display_name')->get();
        $allReviews = Review::orderByDesc('id')->get();

        $revQuery = Review::query()->orderByDesc('id');
        if ($request->filled('reviewRating') && $request->query('reviewRating') !== 'Semua') {
            $revQuery->where('rating', (int) $request->query('reviewRating'));
        }
        if ($request->filled('reviewMember') && $request->query('reviewMember') !== 'Semua') {
            $needle = strtolower(trim((string) $request->query('reviewMember')));
            $revQuery->whereRaw('LOWER(assigned_member_name) LIKE ?', ["%{$needle}%"]);
        }
        if ($request->filled('reviewPackage') && $request->query('reviewPackage') !== 'Semua') {
            $needle = strtolower(trim((string) $request->query('reviewPackage')));
            $revQuery->whereRaw('LOWER(package_label) LIKE ?', ["%{$needle}%"]);
        }
        if ($request->filled('reviewTicket')) {
            $needle = strtolower(trim((string) $request->query('reviewTicket')));
            $revQuery->whereRaw('LOWER(ticket_code) LIKE ?', ["%{$needle}%"]);
        }
        $filteredReviews = $revQuery->get();

        $satisfaction = JaskarHelper::buildSatisfactionAnalytics();

        $memberEvaluations = $allMembers->map(function ($m) use ($allReviews, $allOrders) {
            $lid = $m->legacy_id ?: (string) $m->id;
            $memberRevs = $allReviews->filter(fn ($r) => $r->assigned_member_id === $lid)->values();
            $assignedCount = $allOrders->filter(fn ($o) => $o->assigned_member_id === $lid)->count();
            $avg = $memberRevs->count() > 0 ? round($memberRevs->avg('rating'), 2) : 0;
            $badge = 'Belum Dinilai';
            if ($memberRevs->count() > 0) {
                $badge = $avg >= 4.5 ? 'Pelayanan Terbaik' : ($avg >= 3.5 ? 'Baik' : 'Perlu Evaluasi');
            }
            return [
                'id' => $lid,
                'db_id' => $m->id,
                'username' => $m->username,
                'display_name' => $m->display_name,
                'phone' => $m->phone,
                'wa_number' => $m->wa_number,
                'unit' => $m->unit,
                'specialty' => $m->specialty,
                'village' => $m->village,
                'avatar_url' => $m->avatar_url,
                'status_avail' => $m->status_avail,
                'available' => $m->status_avail === 'siap',
                'assignedCount' => $assignedCount,
                'reviewCount' => $memberRevs->count(),
                'avgRating' => $avg,
                'evaluationBadge' => $badge,
                'recentReviews' => $memberRevs->take(3)->values(),
            ];
        })->values();

        $stats = [
            'total' => $allOrders->count(),
            'waitingConfirmation' => $allOrders->filter(fn ($o) => in_array($o->status, ['Menunggu Konfirmasi', 'Pesanan Masuk'], true))->count(),
            'searchingMember' => $allOrders->where('status', 'Mencari Anggota')->count(),
            'assigned' => $allOrders->where('status', 'Anggota Ditugaskan')->count(),
            'inProgress' => $allOrders->where('status', 'Sedang Diproses')->count(),
            'completed' => $allOrders->where('status', 'Selesai')->count(),
            'cancelled' => $allOrders->where('status', 'Dibatalkan')->count(),
            'membersAvailable' => $allMembers->where('status_avail', 'siap')->count(),
            'membersOnDuty' => $allMembers->where('status_avail', 'bertugas')->count(),
            'totalReviews' => $satisfaction['combinedTotal'],
            'orderReviewsCount' => $allReviews->count(),
            'avgRating' => $satisfaction['combinedAvgRating'],
            'ratingCounts' => $satisfaction['overallRatingCounts'],
        ];

        $ppobTransactions = PpobTransaction::orderByDesc('id')->limit(100)->get();
        $ppobSuccess = $ppobTransactions->where('status', 'Berhasil');
        $ppobSummary = [
            'totalTx' => $ppobTransactions->count(),
            'pendingCount' => $ppobTransactions->filter(fn ($t) => in_array($t->status, ['Menunggu Pembayaran', 'Menunggu Konfirmasi', 'Sedang Diproses'], true))->count(),
            'totalOmzet' => (int) $ppobSuccess->sum('sell_price'),
            'totalMargin' => (int) $ppobSuccess->sum('margin'),
        ];

        $customRequests = CustomRequest::orderByDesc('id')->limit(100)->get()->map(fn ($r) => JaskarHelper::hydrateCustomRequest($r));
        $payments = Payment::orderByDesc('id')->limit(150)->get();

        $financeSummary = [
            'totalTransactions' => $payments->count(),
            'qrisTotal' => (int) $payments->where('method', 'QRIS')->where('status', 'Lunas')->sum('total_amount'),
            'cashTotal' => (int) $payments->where('method', 'CASH')->where('status', 'Lunas')->sum('total_amount'),
            'totalRevenue' => (int) $payments->where('status', 'Lunas')->sum('total_amount'),
            'unverifiedCount' => $payments->filter(fn ($p) => in_array($p->status, ['Menunggu Verifikasi Admin', 'Menunggu Pembayaran', 'Menunggu Konfirmasi Petugas'], true))->count(),
            'rejectedCount' => $payments->where('status', 'Pembayaran Ditolak')->count(),
        ];

        return response()->json([
            'stats' => $stats,
            'orders' => $filteredOrders,
            'members' => $memberEvaluations,
            'reviews' => $filteredReviews,
            'serviceSatisfaction' => $satisfaction['serviceSatisfaction'],
            'serviceRatings' => $satisfaction['manualRatings'],
            'ppobTransactions' => $ppobTransactions,
            'ppobSummary' => $ppobSummary,
            'customRequests' => $customRequests,
            'payments' => $payments,
            'paymentConfig' => JaskarHelper::getPaymentConfig(),
            'financeSummary' => $financeSummary,
            'botConfig' => JaskarHelper::getBotConfig(),
            'activeDutyAdminId' => JaskarHelper::getActiveDutyAdminId(),
            'dutyAdmins' => JaskarHelper::getDutyAdminsWithStatus(),
            'activityLogs' => ActivityLog::orderByDesc('id')->limit(40)->get(),
            'unreadNotifications' => Notification::where('is_read', false)->count(),
        ]);
    }

    public function orders(Request $request)
    {
        $query = Order::query()->orderByDesc('id');
        if ($request->filled('status') && $request->query('status') !== 'Semua') {
            $query->where('status', $request->query('status'));
        }
        return response()->json($query->get()->map(fn ($o) => JaskarHelper::hydrateOrder($o, true)));
    }

    public function requestMember(Request $request, int $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.'], 404);
        }

        $memberIds = $request->input('memberIds');
        $note = trim((string) $request->input('note', ''));
        $targets = (is_array($memberIds) && count($memberIds) > 0)
            ? $memberIds
            : User::where('role', 'member')->where('status_avail', 'siap')->pluck('legacy_id')->filter()->values()->all();

        $admin = $request->user();

        DB::transaction(function () use ($order, $targets, $note, $admin) {
            foreach ($targets as $mId) {
                $mUser = User::where('legacy_id', $mId)->first();
                WillingnessRequest::updateOrCreate(
                    ['order_id' => $order->id, 'member_id' => $mId],
                    [
                        'member_user_id' => $mUser?->id,
                        'response' => 'pending',
                        'note' => $note,
                        'requested_by' => $admin->display_name,
                    ]
                );
            }

            if (in_array($order->status, ['Menunggu Konfirmasi', 'Pesanan Masuk'], true)) {
                $order->update([
                    'status' => 'Mencari Anggota',
                    'admin_id' => $admin->legacy_id ?: (string) $admin->id,
                    'admin_name' => $admin->display_name,
                    'admin_wa' => $admin->wa_number,
                ]);
                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'status' => 'Mencari Anggota',
                    'note' => "Admin {$admin->display_name} mencari anggota yang tersedia (" . count($targets) . " anggota dihubungi).",
                    'actor_name' => $admin->display_name,
                    'created_at' => now(),
                ]);
                JaskarHelper::addNotification(
                    "Mencari Anggota ({$order->ticket_code})",
                    "Admin sedang mencari anggota Karang Taruna untuk tiket {$order->ticket_code}.",
                    'pesanan',
                    $order->ticket_code
                );
                JaskarHelper::addAdminChatNote(
                    "Admin telah memeriksa tiket {$order->ticket_code} dan sedang mencarikan anggota yang siap bertugas."
                );
            }
        });

        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'CARI_ANGGOTA',
            $order->ticket_code,
            'Mengirim permintaan ke ' . count($targets) . ' anggota',
            $request->ip()
        );

        return response()->json(JaskarHelper::hydrateOrder($order->fresh(), true));
    }

    public function assignMember(Request $request, int $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.'], 404);
        }

        $memberId = (string) $request->input('memberId', '');
        $member = User::where('role', 'member')
            ->where(fn ($q) => $q->where('legacy_id', $memberId)->orWhere('id', is_numeric($memberId) ? (int) $memberId : -1))
            ->first();

        if (!$member) {
            return response()->json(['error' => 'Anggota tidak ditemukan.'], 404);
        }
        if ($member->status_avail === 'tidak_tersedia') {
            return response()->json(['error' => "{$member->display_name} sedang Tidak Tersedia."], 400);
        }

        $admin = $request->user();
        $memberLegacyId = $member->legacy_id ?: (string) $member->id;

        DB::transaction(function () use ($order, $member, $admin, $memberLegacyId) {
            $order->update([
                'status' => 'Anggota Ditugaskan',
                'admin_id' => $admin->legacy_id ?: (string) $admin->id,
                'admin_name' => $admin->display_name,
                'admin_wa' => $admin->wa_number,
                'assigned_member_id' => $memberLegacyId,
                'assigned_member_name' => $member->display_name,
                'assigned_member_unit' => $member->unit,
                'assigned_member_phone' => $member->phone,
            ]);

            $member->update(['status_avail' => 'bertugas', 'available' => false]);
            MemberProfile::where('user_id', $member->id)->update(['status_avail' => 'bertugas', 'available' => false]);

            OrderAssignment::create([
                'order_id' => $order->id,
                'member_user_id' => $member->id,
                'assigned_by_user_id' => $admin->id,
                'member_legacy_id' => $memberLegacyId,
                'status' => 'assigned',
                'assigned_at' => now(),
            ]);

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Anggota Ditugaskan',
                'note' => "{$member->display_name} ({$member->unit}) ditetapkan sebagai pelaksana oleh Admin.",
                'actor_name' => $admin->display_name,
                'created_at' => now(),
            ]);
        });

        JaskarHelper::addNotification(
            "Anggota Ditugaskan ({$order->ticket_code})",
            "{$member->display_name} ({$member->unit}, {$member->phone}) ditugaskan untuk tiket {$order->ticket_code}.",
            'pesanan',
            $order->ticket_code
        );
        JaskarHelper::addAdminChatNote(
            "Info Anggota ({$order->ticket_code}): {$member->display_name} ({$member->unit}, WA: {$member->phone}) telah ditugaskan menangani pesanan Anda."
        );
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'TUGASKAN_ANGGOTA',
            $order->ticket_code,
            "Menetapkan {$member->display_name}",
            $request->ip()
        );

        return response()->json(JaskarHelper::hydrateOrder($order->fresh(), true));
    }

    public function updateOrderStatus(Request $request, int $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.'], 404);
        }

        $allowed = [
            'Pesanan Masuk',
            'Menunggu Konfirmasi',
            'Pesanan Diterima',
            'Pesanan Dikonfirmasi',
            'Mencari Anggota',
            'Anggota Ditugaskan',
            'Driver Menuju Lokasi',
            'Sedang Diproses',
            'Dalam Perjalanan',
            'Sedang Dikerjakan',
            'Selesai',
            'Dibatalkan',
        ];

        $status = $request->input('status');
        if ($status && !in_array($status, $allowed, true)) {
            return response()->json(['error' => 'Status pesanan tidak valid.'], 400);
        }

        $admin = $request->user();
        $oldStatus = $order->status;
        $nextStatus = $status ?: $oldStatus;
        $nextInternal = $request->has('internalNotes') ? (string) $request->input('internalNotes') : $order->internal_notes;
        $nextVehicle = $request->has('vehicleNumber') ? trim((string) $request->input('vehicleNumber')) : ($order->vehicle_number ?? '');
        $nextTripNote = $request->has('tripNote') ? trim((string) $request->input('tripNote')) : ($order->trip_note ?? '');

        $nextMemberId = $order->assigned_member_id ?? '';
        $nextMemberName = $order->assigned_member_name ?? '';
        $nextMemberUnit = $order->assigned_member_unit ?? '';
        $nextMemberPhone = $order->assigned_member_phone ?? '';

        if ($request->filled('driverId')) {
            $drv = User::where('role', 'member')->where('legacy_id', $request->input('driverId'))->first();
            if ($drv) {
                $nextMemberId = $drv->legacy_id ?: (string) $drv->id;
                $nextMemberName = $drv->display_name;
                $nextMemberUnit = $drv->unit;
                $nextMemberPhone = $drv->phone;
                if (!in_array($nextStatus, ['Selesai', 'Dibatalkan'], true)) {
                    $drv->update(['status_avail' => 'bertugas', 'available' => false]);
                }
            }
        }

        DB::transaction(function () use (
            $order, $nextStatus, $nextInternal, $nextVehicle, $nextTripNote,
            $nextMemberId, $nextMemberName, $nextMemberUnit, $nextMemberPhone,
            $admin, $status, $oldStatus, $request
        ) {
            $oldTripNote = $order->trip_note;

            $order->update([
                'status' => $nextStatus,
                'internal_notes' => $nextInternal,
                'vehicle_number' => $nextVehicle,
                'trip_note' => $nextTripNote,
                'assigned_member_id' => $nextMemberId,
                'assigned_member_name' => $nextMemberName,
                'assigned_member_unit' => $nextMemberUnit,
                'assigned_member_phone' => $nextMemberPhone,
                'admin_id' => $admin->legacy_id ?: (string) $admin->id,
                'admin_name' => $admin->display_name,
                'admin_wa' => $admin->wa_number,
            ]);

            if (in_array($nextStatus, ['Selesai', 'Dibatalkan'], true) && $nextMemberId !== '') {
                $m = User::where('legacy_id', $nextMemberId)->first();
                if ($m) {
                    $m->update(['status_avail' => 'siap', 'available' => true]);
                    MemberProfile::where('user_id', $m->id)->update(['status_avail' => 'siap', 'available' => true]);
                }
                OrderAssignment::where('order_id', $order->id)->update([
                    'status' => $nextStatus === 'Selesai' ? 'completed' : 'cancelled',
                    'completed_at' => now(),
                ]);
            }

            if (($status && $status !== $oldStatus) || ($nextTripNote !== '' && $nextTripNote !== $oldTripNote)) {
                $histNote = $nextTripNote !== ''
                    ? "{$nextTripNote} (Status: {$nextStatus})"
                    : "Status diperbarui menjadi {$nextStatus} oleh Admin.";
                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'status' => $nextStatus,
                    'note' => $histNote,
                    'actor_name' => $admin->display_name,
                    'created_at' => now(),
                ]);

                $notifMap = [
                    'Mencari Anggota' => ["Mencari Anggota ({$order->ticket_code})", 'Admin sedang mencarikan anggota yang siap bertugas.'],
                    'Sedang Diproses' => ["Pesanan Diproses ({$order->ticket_code})", ($order->assigned_member_name ?: 'Anggota') . ' mulai menjalankan tugas.'],
                    'Selesai' => ["Pesanan Selesai ({$order->ticket_code})", 'Layanan selesai! Silakan berikan rating & ulasan Anda.'],
                    'Dibatalkan' => ["Pesanan Dibatalkan ({$order->ticket_code})", "Tiket {$order->ticket_code} dibatalkan oleh admin."],
                ];
                if (isset($notifMap[$nextStatus])) {
                    JaskarHelper::addNotification($notifMap[$nextStatus][0], $notifMap[$nextStatus][1], 'pesanan', $order->ticket_code);
                    JaskarHelper::addAdminChatNote("{$notifMap[$nextStatus][0]}: {$notifMap[$nextStatus][1]}");
                }
                JaskarHelper::logActivity(
                    $admin->legacy_id ?: (string) $admin->id,
                    $admin->display_name,
                    'UBAH_STATUS',
                    $order->ticket_code,
                    "{$oldStatus} → {$nextStatus}",
                    $request->ip()
                );
            } elseif ($request->has('internalNotes')) {
                JaskarHelper::logActivity(
                    $admin->legacy_id ?: (string) $admin->id,
                    $admin->display_name,
                    'CATATAN_INTERNAL',
                    $order->ticket_code,
                    'Memperbarui catatan internal',
                    $request->ip()
                );
            }
        });

        return response()->json(JaskarHelper::hydrateOrder($order->fresh(), true));
    }

    public function createMember(Request $request)
    {
        $displayName = trim((string) $request->input('displayName', ''));
        $phone = trim((string) $request->input('phone', ''));
        $specialty = trim((string) $request->input('specialty', ''));

        if ($displayName === '' || $phone === '' || $specialty === '') {
            return response()->json(['error' => 'Nama, WhatsApp, dan keahlian anggota wajib diisi.'], 400);
        }

        $digits = preg_replace('/\D/', '', $phone);
        $waNumber = str_starts_with($digits, '62') ? $digits : (str_starts_with($digits, '0') ? '62' . substr($digits, 1) : '62' . $digits);
        $slug = substr(preg_replace('/[^a-z0-9]/', '', strtolower($displayName)), 0, 10) ?: 'member';
        $suffix = substr((string) time(), -4);
        $id = "mem-{$slug}-{$suffix}";
        $username = $slug . substr((string) time(), -3);
        $memberRoleId = Role::where('name', 'member')->value('id');

        $user = User::create([
            'legacy_id' => $id,
            'username' => $username,
            'name' => $displayName,
            'display_name' => $displayName,
            'email' => "{$username}@jaskar.local",
            'password' => Hash::make(env('JASKAR_MEMBER_PASS', 'JaskarAnggota#2026')),
            'role_id' => $memberRoleId,
            'role' => 'member',
            'phone' => $phone,
            'wa_number' => $waNumber,
            'unit' => trim((string) ($request->input('unit') ?: 'Karang Taruna Cikancung')),
            'specialty' => $specialty,
            'village' => trim((string) ($request->input('village') ?: 'Kecamatan Cikancung')),
            'avatar_url' => trim((string) $request->input('avatarUrl', '')),
            'status_avail' => 'siap',
            'available' => true,
        ]);

        MemberProfile::create([
            'user_id' => $user->id,
            'unit' => $user->unit,
            'specialty' => $user->specialty,
            'village' => $user->village,
            'status_avail' => 'siap',
            'available' => true,
        ]);

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'TAMBAH_ANGGOTA',
            '',
            "Menambahkan anggota {$displayName}",
            $request->ip()
        );

        return response()->json(['ok' => true, 'id' => $id], 201);
    }

    public function updateMemberStatus(Request $request, string $id)
    {
        $statusAvail = $request->input('statusAvail');
        if (!in_array($statusAvail, ['siap', 'bertugas', 'tidak_tersedia'], true)) {
            return response()->json(['error' => 'Status ketersediaan tidak valid.'], 400);
        }

        $member = User::where('role', 'member')
            ->where(fn ($q) => $q->where('legacy_id', $id)->orWhere('id', is_numeric($id) ? (int) $id : -1))
            ->first();

        if ($member) {
            $member->update([
                'status_avail' => $statusAvail,
                'available' => $statusAvail === 'siap',
            ]);
            MemberProfile::where('user_id', $member->id)->update([
                'status_avail' => $statusAvail,
                'available' => $statusAvail === 'siap',
            ]);
        }

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'UBAH_STATUS_ANGGOTA',
            '',
            "{$id} → {$statusAvail}",
            $request->ip()
        );
        return response()->json(['ok' => true]);
    }

    public function listUsers()
    {
        return response()->json(User::orderByDesc('id')->get()->map->toFrontendArray());
    }

    public function storeService(Request $request)
    {
        $data = $request->validate([
            'name' => 'required|string|max:150',
            'category' => 'required|string|max:120',
            'basePrice' => 'nullable|integer|min:0',
            'duration' => 'nullable|string|max:80',
            'desc' => 'nullable|string',
            'available' => 'boolean',
            'theme' => 'nullable|string|max:40',
            'accentColor' => 'nullable|string|max:20',
        ]);

        $cat = ServiceCategory::firstOrCreate(
            ['name' => $data['category']],
            ['slug' => strtolower(preg_replace('/[^a-z0-9]+/i', '-', $data['category'])), 'is_active' => true]
        );

        $srv = Service::create([
            'legacy_id' => 'srv-' . strtolower(preg_replace('/[^a-z0-9]/i', '', $data['name'])) . '-' . substr((string) time(), -3),
            'category_id' => $cat->id,
            'category_name' => $cat->name,
            'name' => $data['name'],
            'theme' => $data['theme'] ?? 'ice',
            'accent_color' => $data['accentColor'] ?? '#0B63F6',
            'base_price' => $data['basePrice'] ?? null,
            'duration' => $data['duration'] ?? '1–2 jam',
            'available' => $data['available'] ?? true,
            'description' => $data['desc'] ?? '',
            'facilities_json' => [],
            'terms_json' => [],
        ]);

        return response()->json($srv, 201);
    }

    public function updateService(Request $request, string $id)
    {
        $srv = Service::where('legacy_id', $id)->orWhere('id', is_numeric($id) ? (int) $id : -1)->first();
        if (!$srv) {
            return response()->json(['error' => 'Layanan tidak ditemukan.'], 404);
        }

        $srv->update(array_filter([
            'name' => $request->input('name'),
            'category_name' => $request->input('category'),
            'base_price' => $request->has('basePrice') ? $request->input('basePrice') : $srv->base_price,
            'duration' => $request->input('duration'),
            'available' => $request->has('available') ? (bool) $request->input('available') : $srv->available,
            'description' => $request->input('desc'),
        ], fn ($v) => $v !== null));

        return response()->json($srv->fresh());
    }

    public function deleteService(string $id)
    {
        $srv = Service::where('legacy_id', $id)->orWhere('id', is_numeric($id) ? (int) $id : -1)->first();
        if (!$srv) {
            return response()->json(['error' => 'Layanan tidak ditemukan.'], 404);
        }
        $srv->delete();
        return response()->json(['ok' => true]);
    }

    public function moderateReview(Request $request, int $id)
    {
        $rev = Review::find($id);
        if (!$rev) {
            return response()->json(['error' => 'Ulasan tidak ditemukan.'], 404);
        }

        $status = $request->input('status');
        $nextStatus = ($status && in_array($status, ['approved', 'hidden', 'pending'], true)) ? $status : $rev->status;
        $nextReply = $request->has('adminReply') ? trim((string) $request->input('adminReply')) : $rev->admin_reply;
        $nextFollowed = $request->has('followedUp') ? (bool) $request->input('followedUp') : $rev->followed_up;

        $admin = $request->user();
        $rev->update([
            'status' => $nextStatus,
            'admin_reply' => $nextReply,
            'followed_up' => $nextFollowed,
            'moderated_by' => $admin->display_name,
        ]);

        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'MODERASI_ULASAN',
            $rev->ticket_code,
            "Status: {$nextStatus}" . ($nextFollowed ? ', Ditindaklanjuti' : '') . ($nextReply ? ', Dibalas admin' : ''),
            $request->ip()
        );

        return response()->json(['ok' => true]);
    }

    public function addServiceRating(Request $request)
    {
        $serviceId = (string) $request->input('serviceId', '');
        $customerName = trim((string) $request->input('customerName', ''));
        $rating = (int) $request->input('rating', 0);

        $srv = collect(JaskarCatalog::services())->firstWhere('id', $serviceId);
        if (!$srv) {
            return response()->json(['error' => 'Layanan jasa tidak ditemukan.'], 400);
        }
        if ($customerName === '' || $rating < 1 || $rating > 5) {
            return response()->json(['error' => 'Nama pelanggan dan rating 1–5 bintang wajib diisi.'], 400);
        }

        $admin = $request->user();
        $created = ServiceRating::create([
            'service_fk_id' => Service::where('legacy_id', $srv['id'])->value('id'),
            'service_id' => $srv['id'],
            'service_name' => $srv['name'],
            'category' => $srv['category'],
            'customer_name' => $customerName,
            'rating' => $rating,
            'comment' => trim((string) $request->input('comment', '')),
            'status' => $request->input('status') === 'hidden' ? 'hidden' : 'approved',
            'source' => 'admin',
            'created_by' => $admin->display_name,
        ]);

        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'TAMBAH_RATING_LAYANAN',
            '',
            "{$srv['name']} — {$rating}★ dari {$customerName}",
            $request->ip()
        );

        return response()->json($created, 201);
    }

    public function updateServiceRating(Request $request, int $id)
    {
        $existing = ServiceRating::find($id);
        if (!$existing) {
            return response()->json(['error' => 'Data kepuasan layanan tidak ditemukan.'], 404);
        }

        $srv = $request->filled('serviceId')
            ? collect(JaskarCatalog::services())->firstWhere('id', $request->input('serviceId'))
            : null;
        $rating = $request->has('rating') && (int) $request->input('rating') >= 1 && (int) $request->input('rating') <= 5
            ? (int) $request->input('rating')
            : $existing->rating;

        $existing->update([
            'service_id' => $srv ? $srv['id'] : $existing->service_id,
            'service_name' => $srv ? $srv['name'] : $existing->service_name,
            'category' => $srv ? $srv['category'] : $existing->category,
            'customer_name' => trim((string) $request->input('customerName', '')) ?: $existing->customer_name,
            'rating' => $rating,
            'comment' => $request->has('comment') ? trim((string) $request->input('comment')) : $existing->comment,
            'status' => in_array($request->input('status'), ['approved', 'hidden'], true) ? $request->input('status') : $existing->status,
        ]);

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'UBAH_RATING_LAYANAN',
            '',
            "{$existing->service_name} — {$existing->rating}★ ({$existing->status})",
            $request->ip()
        );

        return response()->json($existing->fresh());
    }

    public function deleteServiceRating(Request $request, int $id)
    {
        $existing = ServiceRating::find($id);
        if (!$existing) {
            return response()->json(['error' => 'Data kepuasan layanan tidak ditemukan.'], 404);
        }
        $existing->delete();
        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'HAPUS_RATING_LAYANAN',
            '',
            "{$existing->service_name} ({$existing->rating}★ — {$existing->customer_name})",
            $request->ip()
        );
        return response()->json(['ok' => true]);
    }

    public function askBot(Request $request)
    {
        $message = trim((string) $request->input('message', ''));
        if ($message === '') {
            return response()->json(['error' => 'Pesan untuk bot wajib diisi.'], 400);
        }
        return response()->json(array_merge([
            'ok' => true,
            'timestamp' => now()->toIso8601String(),
        ], JaskarHelper::generateAdminBotReply($message)));
    }

    public function updateBotConfig(Request $request)
    {
        if ($request->has('autoReplyEnabled')) {
            ApplicationSetting::updateOrCreate(['key' => 'auto_reply_enabled'], ['value' => $request->input('autoReplyEnabled') ? '1' : '0', 'group' => 'bot']);
        }
        if ($request->filled('botName')) {
            ApplicationSetting::updateOrCreate(['key' => 'bot_name'], ['value' => trim((string) $request->input('botName')), 'group' => 'bot']);
        }
        if ($request->filled('welcomeMessage')) {
            ApplicationSetting::updateOrCreate(['key' => 'welcome_message'], ['value' => trim((string) $request->input('welcomeMessage')), 'group' => 'bot']);
        }
        if (is_array($request->input('customFaqs'))) {
            $clean = collect($request->input('customFaqs'))
                ->filter(fn ($f) => !empty($f['keyword']) && !empty($f['answer']))
                ->values()
                ->map(fn ($f, $idx) => [
                    'id' => $f['id'] ?? ('bot-faq-' . time() . '-' . $idx),
                    'keyword' => trim((string) $f['keyword']),
                    'answer' => trim((string) $f['answer']),
                ])->all();
            ApplicationSetting::updateOrCreate(['key' => 'custom_faqs'], ['value' => json_encode($clean), 'group' => 'bot']);
        }

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'PENGATURAN_BOT',
            '',
            'Memperbarui konfigurasi Bot Asisten JASA KARTA',
            $request->ip()
        );
        return response()->json(['ok' => true, 'botConfig' => JaskarHelper::getBotConfig()]);
    }

    public function setDutyAdmin(Request $request)
    {
        $adminId = (string) $request->input('adminId', '');
        $targetName = 'Admin Resmi JASKAR (Admin Tetap)';
        $resolvedId = 'adm-official';

        if ($adminId !== 'adm-official') {
            $target = User::where('legacy_id', $adminId)->where('role', 'admin')->where('legacy_id', '!=', 'adm-ketua')->first();
            if (!$target) {
                return response()->json(['error' => 'Admin penanggung jawab tidak valid.'], 400);
            }
            $resolvedId = $target->legacy_id;
            $targetName = $target->display_name;
        }

        ApplicationSetting::updateOrCreate(['key' => 'active_duty_admin_id'], ['value' => $resolvedId, 'group' => 'general']);
        if ($request->filled('schedule')) {
            ApplicationSetting::updateOrCreate(['key' => 'admin_duty_schedule'], ['value' => trim((string) $request->input('schedule')), 'group' => 'general']);
        }

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'ATUR_ADMIN_PIKET',
            '',
            "Admin aktif diatur ke {$targetName}",
            $request->ip()
        );

        return response()->json([
            'ok' => true,
            'activeDutyAdminId' => $resolvedId,
            'whatsappConfig' => JaskarHelper::getOfficialWhatsappConfig(),
            'dutyAdmins' => JaskarHelper::getDutyAdminsWithStatus(),
        ]);
    }

    public function updatePaymentConfig(Request $request)
    {
        if ($request->filled('merchantName')) {
            ApplicationSetting::updateOrCreate(['key' => 'payment_merchant_name'], ['value' => trim((string) $request->input('merchantName')), 'group' => 'payment']);
        }
        if ($request->has('qrisImageUrl')) {
            ApplicationSetting::updateOrCreate(['key' => 'payment_qris_image_url'], ['value' => trim((string) $request->input('qrisImageUrl')), 'group' => 'payment']);
        }
        if ($request->has('qrisEnabled')) {
            ApplicationSetting::updateOrCreate(['key' => 'payment_qris_enabled'], ['value' => $request->input('qrisEnabled') ? '1' : '0', 'group' => 'payment']);
        }
        if ($request->has('cashEnabled')) {
            ApplicationSetting::updateOrCreate(['key' => 'payment_cash_enabled'], ['value' => $request->input('cashEnabled') ? '1' : '0', 'group' => 'payment']);
        }

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'PENGATURAN_PEMBAYARAN',
            '',
            'Memperbarui pengaturan QRIS & CASH JASA KARTA',
            $request->ip()
        );

        return response()->json(['ok' => true, 'paymentConfig' => JaskarHelper::getPaymentConfig()]);
    }

    public function updateWhatsappConfig(Request $request)
    {
        $rawWa = (string) $request->input('officialAdminWa', '');
        $normalized = JaskarHelper::normalizeIndonesianWa($rawWa);
        if (!JaskarHelper::isValidIndonesianWa($normalized)) {
            return response()->json([
                'error' => 'Nomor WhatsApp Admin tidak valid. Gunakan format Indonesia yang benar (contoh: 085199324870 atau 6285199324870, tanpa angka 0 setelah 62).',
            ], 422);
        }

        ApplicationSetting::updateOrCreate(
            ['key' => 'official_admin_wa'],
            ['value' => $normalized, 'group' => 'whatsapp']
        );

        if ($request->filled('officialAdminName')) {
            ApplicationSetting::updateOrCreate(
                ['key' => 'official_admin_name'],
                ['value' => trim((string) $request->input('officialAdminName')), 'group' => 'whatsapp']
            );
        }

        if ($request->has('gpsMaxAccuracyMeters')) {
            $maxAcc = (int) $request->input('gpsMaxAccuracyMeters', 150);
            if ($maxAcc < 10 || $maxAcc > 2000) {
                return response()->json(['error' => 'Batas akurasi GPS harus antara 10 sampai 2000 meter.'], 422);
            }
            ApplicationSetting::updateOrCreate(
                ['key' => 'gps_max_accuracy_meters'],
                ['value' => (string) $maxAcc, 'group' => 'gps']
            );
        }

        if ($request->filled('adminDutySchedule')) {
            ApplicationSetting::updateOrCreate(
                ['key' => 'admin_duty_schedule'],
                ['value' => trim((string) $request->input('adminDutySchedule')), 'group' => 'general']
            );
        }

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'PENGATURAN_WHATSAPP_GPS',
            '',
            "Memperbarui WhatsApp Admin Resmi ({$normalized})",
            $request->ip()
        );

        return response()->json([
            'ok' => true,
            'whatsappConfig' => JaskarHelper::getOfficialWhatsappConfig(),
            'dutyAdmins' => JaskarHelper::getDutyAdminsWithStatus(),
        ]);
    }

    public function verifyPayment(Request $request, int $id)
    {
        $existing = Payment::find($id);
        if (!$existing) {
            return response()->json(['error' => 'Transaksi pembayaran tidak ditemukan.'], 404);
        }

        $action = $request->input('action');
        $nextStatus = $existing->status;

        if ($action === 'approve') {
            if ($existing->method === 'QRIS' && empty($existing->proof_url)) {
                return response()->json(['error' => 'Bukti transfer QRIS belum diunggah customer sehingga tidak dapat disahkan.'], 400);
            }
            $nextStatus = 'Lunas';
        } elseif ($action === 'reject') {
            $nextStatus = 'Pembayaran Ditolak';
        } elseif ($action === 'refund') {
            $nextStatus = 'Refund';
        } elseif ($request->filled('status')) {
            $nextStatus = (string) $request->input('status');
        }

        $nextNote = $request->has('adminNote') ? trim((string) $request->input('adminNote')) : $existing->admin_note;
        $admin = $request->user();

        DB::transaction(function () use ($existing, $nextStatus, $nextNote, $admin) {
            $existing->update([
                'status' => $nextStatus,
                'admin_note' => $nextNote,
                'verified_by' => $admin->display_name,
                'verified_at' => now()->toIso8601String(),
            ]);
            Order::where('ticket_code', $existing->ref_code)->update(['payment_status' => $nextStatus]);
        });

        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'VERIFIKASI_PEMBAYARAN',
            $existing->ref_code,
            "{$existing->tx_code} ({$existing->method}) → {$nextStatus}",
            $request->ip()
        );
        JaskarHelper::addNotification(
            $nextStatus === 'Lunas' ? "Pembayaran Berhasil! ({$existing->ref_code})" : "Status Pembayaran ({$existing->ref_code})",
            $nextStatus === 'Lunas'
                ? 'Pesanan Anda telah dikonfirmasi oleh admin JASA KARTA. Terima kasih telah menggunakan layanan kami.'
                : "Status pembayaran diperbarui menjadi {$nextStatus}" . ($nextNote ? ": {$nextNote}" : '.'),
            'pesanan',
            $existing->ref_code
        );

        return response()->json($existing->fresh());
    }

    public function updatePpob(Request $request, int $id)
    {
        $existing = PpobTransaction::find($id);
        if (!$existing) {
            return response()->json(['error' => 'Transaksi PPOB tidak ditemukan.'], 404);
        }
        $allowed = ['Menunggu Pembayaran', 'Menunggu Konfirmasi', 'Sedang Diproses', 'Berhasil', 'Gagal', 'Refund'];
        $status = $request->input('status');
        $nextStatus = ($status && in_array($status, $allowed, true)) ? $status : $existing->status;
        $nextNote = $request->has('adminNote') ? trim((string) $request->input('adminNote')) : $existing->admin_note;

        $existing->update(['status' => $nextStatus, 'admin_note' => $nextNote]);

        $admin = $request->user();
        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'UPDATE_PPOB',
            $existing->tx_code,
            "{$existing->product_name} ({$existing->target_number}) → {$nextStatus}",
            $request->ip()
        );
        JaskarHelper::addNotification(
            "JASKAR PULSA {$existing->tx_code}",
            "Status {$existing->product_name} ({$existing->target_number}) diperbarui menjadi {$nextStatus}.",
            'pesanan',
            $existing->tx_code
        );

        return response()->json($existing->fresh());
    }

    public function updateCustomRequest(Request $request, int $id)
    {
        $existing = CustomRequest::find($id);
        if (!$existing) {
            return response()->json(['error' => 'Permintaan Jasa Lainnya tidak ditemukan.'], 404);
        }

        $action = $request->input('action');
        $nextStatus = $existing->status;
        $nextQuoted = $request->has('quotedPrice') ? max(0, (int) $request->input('quotedPrice')) : (int) $existing->quoted_price;
        $nextExtra = $request->has('extraFee') ? max(0, (int) $request->input('extraFee')) : (int) $existing->extra_fee;
        $nextMemberId = $existing->assigned_member_id;
        $nextMemberName = $existing->assigned_member_name;
        $nextMemberPhone = $existing->assigned_member_phone;
        $nextNote = $request->has('adminNote') ? trim((string) $request->input('adminNote')) : $existing->admin_note;

        if ($action === 'approve') {
            $nextStatus = 'Disetujui Admin';
        } elseif ($action === 'reject') {
            $nextStatus = 'Ditolak atau Dibatalkan';
        } elseif ($action === 'request_info') {
            $nextStatus = 'Menunggu Informasi Customer';
        } elseif ($action === 'assign') {
            if (in_array($existing->status, ['Menunggu Konfirmasi Admin', 'Ditolak atau Dibatalkan'], true)) {
                return response()->json(['error' => 'Permintaan harus disetujui admin terlebih dahulu sebelum menugaskan petugas.'], 400);
            }
            $mem = User::where('role', 'member')->where('legacy_id', $request->input('memberId'))->first();
            if (!$mem) {
                return response()->json(['error' => 'Petugas tidak ditemukan di database.'], 400);
            }
            $nextMemberId = $mem->legacy_id;
            $nextMemberName = $mem->display_name;
            $nextMemberPhone = $mem->phone;
            $nextStatus = ($nextQuoted > 0 && !$existing->customer_approved)
                ? 'Menunggu Persetujuan Customer'
                : 'Menunggu Konfirmasi Petugas';
        } elseif ($request->filled('status')) {
            $nextStatus = (string) $request->input('status');
        }

        $admin = $request->user();
        $history = is_array($existing->history_json) ? $existing->history_json : [];
        $history[] = [
            'status' => $nextStatus,
            'note' => $nextNote ?: "Status diperbarui oleh {$admin->display_name}.",
            'actor' => $admin->display_name,
            'at' => now()->toIso8601String(),
        ];

        $existing->update([
            'status' => $nextStatus,
            'quoted_price' => $nextQuoted,
            'extra_fee' => $nextExtra,
            'assigned_member_id' => $nextMemberId,
            'assigned_member_name' => $nextMemberName,
            'assigned_member_phone' => $nextMemberPhone,
            'admin_note' => $nextNote,
            'history_json' => $history,
        ]);

        JaskarHelper::logActivity(
            $admin->legacy_id ?: (string) $admin->id,
            $admin->display_name,
            'JASA_LAINNYA_ADMIN',
            $existing->request_code,
            $nextStatus . ($nextMemberName ? " • Petugas: {$nextMemberName}" : ''),
            $request->ip()
        );
        JaskarHelper::addNotification(
            "Jasa Lainnya {$existing->request_code}",
            "Status: {$nextStatus}" . ($nextNote ? " — {$nextNote}" : ''),
            'pesanan',
            $existing->request_code
        );

        return response()->json(JaskarHelper::hydrateCustomRequest($existing->fresh()));
    }

    public function backup(Request $request)
    {
        $stamp = now()->format('Y-m-d_H-i-s');
        $backupDir = storage_path('app/backups');
        if (!is_dir($backupDir)) {
            mkdir($backupDir, 0755, true);
        }
        $backupFile = "jaskar-mysql-backup-{$stamp}.json";
        $payload = [
            'exported_at' => now()->toIso8601String(),
            'users' => User::count(),
            'orders' => Order::all()->toArray(),
            'payments' => Payment::all()->toArray(),
            'reviews' => Review::all()->toArray(),
            'ppob_transactions' => PpobTransaction::all()->toArray(),
            'custom_requests' => CustomRequest::all()->toArray(),
        ];
        file_put_contents($backupDir . DIRECTORY_SEPARATOR . $backupFile, json_encode($payload, JSON_PRETTY_PRINT));

        return response()->json(['ok' => true, 'backupFile' => $backupFile]);
    }
}

