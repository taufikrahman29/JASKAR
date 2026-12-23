<?php

namespace App\Support;

use App\Models\ActivityLog;
use App\Models\ApplicationSetting;
use App\Models\ChatMessage;
use App\Models\ChatThread;
use App\Models\CustomRequest;
use App\Models\Notification;
use App\Models\Order;
use App\Models\Payment;
use App\Models\Review;
use App\Models\Service;
use App\Models\ServiceRating;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class JaskarHelper
{
    public static function isAdminRole(?User $user): bool
    {
        return $user && in_array($user->role, ['admin', 'super_admin', 'operator'], true);
    }

    public static function generateUniqueTicketCode(): string
    {
        $prefix = 'JK-' . date('ym') . '-';
        $maxSeq = 0;
        $codes = Order::withTrashed()
            ->where('ticket_code', 'like', $prefix . '%')
            ->pluck('ticket_code');

        foreach ($codes as $code) {
            $part = substr($code, strlen($prefix));
            if (is_numeric($part)) {
                $maxSeq = max($maxSeq, (int) $part);
            }
        }
        $next = $maxSeq + 1;
        return $prefix . str_pad((string) $next, 4, '0', STR_PAD_LEFT);
    }

    public static function addNotification(string $title, string $body, string $targetTab = 'pesanan', string $ticketCode = ''): void
    {
        try {
            Notification::create([
                'title' => $title,
                'body' => $body,
                'target_tab' => $targetTab,
                'ticket_code' => $ticketCode,
                'is_read' => false,
            ]);
        } catch (\Throwable) {
            // non-critical
        }
    }

    public static function addAdminChatNote(string $text): void
    {
        try {
            $timeLabel = now()->format('H:i');
            $thread = ChatThread::find('thr-admin');
            if (!$thread) {
                $thread = ChatThread::create([
                    'id' => 'thr-admin',
                    'sender' => 'Posko Admin JASA KARTA',
                    'role' => 'Admin Karang Taruna Cikancung',
                    'unread' => true,
                ]);
            }
            ChatMessage::create([
                'thread_id' => $thread->id,
                'sender_type' => 'them',
                'text' => $text,
                'time_label' => $timeLabel,
            ]);
            $thread->update(['unread' => true, 'updated_at' => now()]);
        } catch (\Throwable) {
            // non-critical
        }
    }

    public static function logActivity(string $actorId, string $actorName, string $action, string $targetTicket = '', string $detail = '', ?string $ip = null): void
    {
        try {
            ActivityLog::create([
                'actor_id' => $actorId,
                'actor_name' => $actorName,
                'action' => $action,
                'target_ticket' => $targetTicket,
                'detail' => $detail,
                'ip_address' => $ip,
                'created_at' => now(),
            ]);
        } catch (\Throwable) {
            // non-critical
        }
    }

    public static function hydrateOrder(?Order $order, bool $includeInternal = false): ?array
    {
        if (!$order) {
            return null;
        }
        $order->loadMissing(['histories', 'willingnessRequests', 'review']);

        $memberIds = $order->willingnessRequests->pluck('member_id')->unique()->filter()->values();
        $membersByLegacy = User::whereIn('legacy_id', $memberIds)->get()->keyBy('legacy_id');

        $willingness = $order->willingnessRequests->map(function ($w) use ($membersByLegacy) {
            $u = $membersByLegacy->get($w->member_id);
            return [
                'member_id' => $w->member_id,
                'response' => $w->response,
                'note' => $w->note ?? '',
                'requested_by' => $w->requested_by,
                'updated_at' => $w->updated_at ? $w->updated_at->toIso8601String() : null,
                'display_name' => $u->display_name ?? '',
                'unit' => $u->unit ?? '',
                'specialty' => $u->specialty ?? '',
                'phone' => $u->phone ?? '',
                'status_avail' => $u->status_avail ?? 'siap',
                'available' => $u ? (bool) $u->available : false,
            ];
        })->values()->all();

        $history = $order->histories->map(fn ($h) => [
            'id' => $h->id,
            'status' => $h->status,
            'note' => $h->note ?? '',
            'actor_name' => $h->actor_name,
            'created_at' => $h->created_at,
        ])->values()->all();

        $review = $order->review ? [
            'id' => $order->review->id,
            'ticket_code' => $order->review->ticket_code,
            'customer_name' => $order->review->customer_name,
            'package_label' => $order->review->package_label,
            'assigned_member_id' => $order->review->assigned_member_id,
            'assigned_member_name' => $order->review->assigned_member_name,
            'rating' => $order->review->rating,
            'comment' => $order->review->comment ?? '',
            'feedback' => $order->review->feedback ?? '',
            'photo_url' => $order->review->photo_url ?? '',
            'status' => $order->review->status,
            'admin_reply' => $order->review->admin_reply ?? '',
            'followed_up' => (int) $order->review->followed_up,
            'created_at' => $order->review->created_at?->toIso8601String(),
        ] : null;

        $payment = Payment::where('ref_code', $order->ticket_code)->orderByDesc('id')->first();

        return [
            'id' => $order->id,
            'ticketCode' => $order->ticket_code,
            'customerName' => $order->customer_name,
            'customerWa' => $order->customer_wa,
            'serviceId' => $order->service_id,
            'serviceName' => $order->service_name,
            'category' => $order->category,
            'packageId' => $order->package_id,
            'packageLabel' => $order->package_label,
            'village' => $order->village,
            'address' => $order->address,
            'destination' => $order->destination ?? '',
            'pickupLat' => $order->latitude ?? $order->pickup_lat,
            'pickupLng' => $order->longitude ?? $order->pickup_lng,
            'pickupMapUrl' => $order->pickup_map_url ?? '',
            'latitude' => $order->latitude ?? $order->pickup_lat,
            'longitude' => $order->longitude ?? $order->pickup_lng,
            'accuracy' => $order->accuracy !== null ? (float) $order->accuracy : null,
            'formattedAddress' => $order->formatted_address ?? $order->address,
            'locationUpdatedAt' => $order->location_updated_at?->toIso8601String(),
            'serviceDetails' => $order->service_details_json ?? (object) [],
            'scheduleDate' => $order->schedule_date,
            'scheduleTime' => $order->schedule_time,
            'description' => $order->description,
            'notes' => $order->notes ?? '',
            'photoUrl' => $order->photo_url ?? '',
            'status' => $order->status,
            'adminId' => $order->admin_id ?? '',
            'adminName' => $order->admin_name ?? '',
            'adminWa' => $order->admin_wa ?? '',
            'assignedMemberId' => $order->assigned_member_id ?? '',
            'assignedMemberName' => $order->assigned_member_name ?? '',
            'assignedMemberUnit' => $order->assigned_member_unit ?? '',
            'assignedMemberPhone' => $order->assigned_member_phone ?? '',
            'vehicleNumber' => $order->vehicle_number ?? '',
            'tripNote' => $order->trip_note ?? '',
            'internalNotes' => $includeInternal ? ($order->internal_notes ?? '') : null,
            'paymentMethod' => $order->payment_method ?: 'CASH',
            'paymentStatus' => $order->payment_status ?: 'Belum Memilih Pembayaran',
            'quotedPrice' => (int) $order->quoted_price,
            'assignedDriverId' => $order->assigned_driver_id,
            'driverStatus' => $order->driver_status ?? '',
            'driverAssignment' => self::hydrateLatestDriverAssignment($order),
            'payment' => $payment ? $payment->toArray() : null,
            'createdAt' => $order->created_at?->toIso8601String(),
            'updatedAt' => $order->updated_at?->toIso8601String(),
            'history' => $history,
            'willingnessRequests' => $willingness,
            'review' => $review,
        ];
    }

    public static function haversineMeters(float $lat1, float $lng1, float $lat2, float $lng2): int
    {
        $earthRadius = 6371000;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) * sin($dLat / 2)
            + cos(deg2rad($lat1)) * cos(deg2rad($lat2))
            * sin($dLng / 2) * sin($dLng / 2);
        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));
        return (int) round($earthRadius * $c);
    }

    public static function formatDistanceLabel(?int $meters): string
    {
        if ($meters === null) {
            return 'GPS belum tersedia';
        }
        if ($meters < 1000) {
            return "{$meters} meter";
        }
        return number_format($meters / 1000, 1, '.', '') . ' km';
    }

    public static function expireStaleDriverAssignments(): void
    {
        try {
            $stale = \App\Models\DriverAssignment::with(['order', 'driver'])
                ->where('status', 'pending')
                ->whereNotNull('expires_at')
                ->where('expires_at', '<', now())
                ->get();

            foreach ($stale as $asg) {
                $asg->update(['status' => 'expired', 'responded_at' => now()]);
                if ($asg->order && !$asg->order->assigned_driver_id) {
                    $asg->order->update(['driver_status' => 'Waktu Respon Driver Habis']);
                    \App\Models\OrderStatusHistory::create([
                        'order_id' => $asg->order->id,
                        'status' => $asg->order->status,
                        'note' => 'Penawaran ke driver ' . ($asg->driver?->full_name ?? '-') . ' melewati batas waktu.',
                        'actor_name' => 'Sistem JASKAR',
                        'created_at' => now(),
                    ]);
                    self::addNotification(
                        "Driver Tidak Merespons ({$asg->order->ticket_code})",
                        "Penawaran tugas ke " . ($asg->driver?->full_name ?? 'Driver') . " kedaluwarsa. Silakan pilih driver lain.",
                        'pesanan',
                        $asg->order->ticket_code
                    );
                }
            }
        } catch (\Throwable) {
            // non-critical
        }
    }

    public static function hydrateLatestDriverAssignment(Order $order): ?array
    {
        $latest = $order->driverAssignments()->with('driver')->first();
        if (!$latest) {
            return null;
        }
        return [
            'id' => $latest->id,
            'driverId' => $latest->driver_id,
            'driverName' => $latest->driver?->full_name ?? '',
            'driverWa' => $latest->driver?->wa_number ?? '',
            'plateNumber' => $latest->driver?->plate_number ?? '',
            'vehicleBrand' => $latest->driver?->vehicle_brand ?? '',
            'vehicleType' => $latest->driver?->vehicle_type ?? '',
            'mode' => $latest->assignment_mode,
            'distanceMeters' => $latest->distance_meters,
            'distanceLabel' => self::formatDistanceLabel($latest->distance_meters),
            'estimatedFare' => (int) $latest->estimated_fare,
            'status' => $latest->status,
            'rejectionReason' => $latest->rejection_reason ?? '',
            'offeredAt' => $latest->offered_at?->toIso8601String(),
            'expiresAt' => $latest->expires_at?->toIso8601String(),
            'respondedAt' => $latest->responded_at?->toIso8601String(),
        ];
    }

    public static function hydrateDriver(\App\Models\Driver $driver, ?float $targetLat = null, ?float $targetLng = null): array
    {
        $driver->loadMissing(['user', 'latestLocation', 'currentOrder']);
        $loc = $driver->latestLocation;
        $hasGps = $loc !== null && $loc->latitude !== null && $loc->longitude !== null;
        $distanceMeters = null;
        if ($hasGps && $targetLat !== null && $targetLng !== null) {
            $distanceMeters = self::haversineMeters((float) $loc->latitude, (float) $loc->longitude, $targetLat, $targetLng);
        }

        $reasons = [];
        if (!$driver->is_active) $reasons[] = 'Akun nonaktif';
        if (!$driver->is_online) $reasons[] = 'Driver offline';
        if (!$hasGps) $reasons[] = 'GPS belum aktif';
        if ($driver->current_order_id !== null) $reasons[] = 'Sedang menjalankan pesanan';
        if (!$driver->is_willing) $reasons[] = 'Belum bersedia menerima order';

        $completedAssignments = $driver->assignments()->where('status', 'completed')->get();
        $completedCount = $completedAssignments->count();
        $totalEarnings = (int) $completedAssignments->sum('estimated_fare');
        $orderIds = $driver->assignments()->where('status', 'completed')->pluck('order_id');
        $ratingAvg = $orderIds->isNotEmpty()
            ? round((float) Review::whereIn('order_id', $orderIds)->avg('rating'), 2)
            : 0.0;

        return [
            'id' => $driver->id,
            'userId' => $driver->user_id,
            'username' => $driver->user?->username ?? '',
            'fullName' => $driver->full_name,
            'waNumber' => $driver->wa_number,
            'avatarUrl' => $driver->avatar_url ?? '',
            'vehicleType' => $driver->vehicle_type,
            'vehicleBrand' => $driver->vehicle_brand,
            'plateNumber' => $driver->plate_number,
            'isActive' => (bool) $driver->is_active,
            'isOnline' => (bool) $driver->is_online,
            'isWilling' => (bool) $driver->is_willing,
            'currentOrderId' => $driver->current_order_id,
            'currentOrderTicket' => $driver->currentOrder?->ticket_code ?? '',
            'lastSeenAt' => $driver->last_seen_at?->toIso8601String(),
            'latestLocation' => $hasGps ? [
                'latitude' => (float) $loc->latitude,
                'longitude' => (float) $loc->longitude,
                'accuracy' => $loc->accuracy !== null ? (float) $loc->accuracy : null,
                'recordedAt' => $loc->recorded_at?->toIso8601String(),
            ] : null,
            'distanceMeters' => $distanceMeters,
            'distanceLabel' => self::formatDistanceLabel($distanceMeters),
            'eligible' => count($reasons) === 0,
            'ineligibleReason' => implode(', ', $reasons),
            'completedTrips' => $completedCount,
            'totalEarnings' => $totalEarnings,
            'ratingAvg' => $ratingAvg,
            'faceVerification' => [
                'driverId' => $driver->id,
                'verificationStatus' => $driver->verification_status ?: 'pending',
                'verificationSessionId' => $driver->verification_session_id,
                'verificationTimestamp' => $driver->verification_timestamp?->toIso8601String(),
                'acceptedOrdersCount' => (int) ($driver->accepted_orders_count ?? 0),
                'verificationLimit' => (int) ($driver->verification_limit ?: 3),
                'remainingOrders' => (int) ($driver->remaining_orders ?? 0),
                'lastVerificationAt' => $driver->last_verification_at?->toIso8601String(),
                'nextVerificationRequired' => (bool) ($driver->next_verification_required ?? true),
                'biometricConsent' => (bool) ($driver->biometric_consent ?? false),
            ],
        ];
    }

    public static function hydrateCustomRequest(?CustomRequest $row): ?array
    {
        if (!$row) {
            return null;
        }
        $payment = Payment::where('ref_code', $row->request_code)->orderByDesc('id')->first();
        return [
            'id' => $row->id,
            'requestCode' => $row->request_code,
            'customerName' => $row->customer_name,
            'customerWa' => $row->customer_wa,
            'serviceType' => $row->service_type,
            'description' => $row->description,
            'address' => $row->address,
            'scheduleDate' => $row->schedule_date,
            'scheduleTime' => $row->schedule_time,
            'budgetEstimate' => $row->budget_estimate ?? '',
            'photoUrl' => $row->photo_url ?? '',
            'status' => $row->status,
            'quotedPrice' => (int) $row->quoted_price,
            'extraFee' => (int) $row->extra_fee,
            'customerApproved' => (bool) $row->customer_approved,
            'assignedMemberId' => $row->assigned_member_id ?? '',
            'assignedMemberName' => $row->assigned_member_name ?? '',
            'assignedMemberPhone' => $row->assigned_member_phone ?? '',
            'adminNote' => $row->admin_note ?? '',
            'history' => $row->history_json ?? [],
            'payment' => $payment ? $payment->toArray() : null,
            'createdAt' => $row->created_at?->toIso8601String(),
            'updatedAt' => $row->updated_at?->toIso8601String(),
        ];
    }

    public static function normalizeIndonesianWa(?string $raw): string
    {
        $digits = preg_replace('/\D/', '', (string) $raw);
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '0')) {
            $digits = '62' . substr($digits, 1);
        } elseif (!str_starts_with($digits, '62')) {
            $digits = '62' . $digits;
        }
        // Remove erroneous leading zero right after 62 (e.g. 620851 -> 62851)
        if (str_starts_with($digits, '620')) {
            $digits = '62' . ltrim(substr($digits, 2), '0');
        }
        return $digits;
    }

    public static function isValidIndonesianWa(string $normalized): bool
    {
        return (bool) preg_match('/^62[1-9][0-9]{7,13}$/', $normalized);
    }

    public static function getOfficialWhatsappConfig(): array
    {
        $rawWa = ApplicationSetting::where('key', 'official_admin_wa')->value('value') ?: '6285199324870';
        $normalized = self::normalizeIndonesianWa($rawWa);
        $valid = self::isValidIndonesianWa($normalized);
        $name = ApplicationSetting::where('key', 'official_admin_name')->value('value') ?: 'Admin Resmi JASKAR';
        $maxAcc = (int) (ApplicationSetting::where('key', 'gps_max_accuracy_meters')->value('value') ?: 150);
        $schedule = ApplicationSetting::where('key', 'admin_duty_schedule')->value('value') ?: 'Setiap Hari 07.00 - 20.00 WIB';

        return [
            'officialAdminWa' => $valid ? $normalized : '',
            'officialAdminName' => $name,
            'officialAdminWaValid' => $valid,
            'officialAdminWaLink' => $valid ? "https://wa.me/{$normalized}" : '',
            'gpsMaxAccuracyMeters' => max(10, min(2000, $maxAcc)),
            'activeDutyAdminId' => self::getActiveDutyAdminId(),
            'adminDutySchedule' => $schedule,
        ];
    }

    public static function getPaymentConfig(): array
    {
        $map = ApplicationSetting::where('key', 'like', 'payment_%')->pluck('value', 'key');
        return [
            'merchantName' => $map['payment_merchant_name'] ?? 'JASA KARTA CIKANCUNG',
            'qrisImageUrl' => $map['payment_qris_image_url'] ?? '',
            'qrisEnabled' => ($map['payment_qris_enabled'] ?? '1') !== '0',
            'cashEnabled' => ($map['payment_cash_enabled'] ?? '1') !== '0',
        ];
    }

    public static function getActiveDutyAdminId(): string
    {
        return ApplicationSetting::where('key', 'active_duty_admin_id')->value('value') ?: 'adm-official';
    }

    public static function getDutyAdminsWithStatus(): array
    {
        $activeDutyId = self::getActiveDutyAdminId();
        $officialCfg = self::getOfficialWhatsappConfig();
        $officialWa = $officialCfg['officialAdminWa'] ?: '6285199324870';
        $officialDisplay = str_starts_with($officialWa, '62') ? '0' . substr($officialWa, 2) : $officialWa;

        $admins = User::where('role', 'admin')
            ->where('legacy_id', '!=', 'adm-ketua')
            ->orderByDesc('id')
            ->get();

        $activeTokenUserIds = DB::table('personal_access_tokens')
            ->where('tokenable_type', User::class)
            ->pluck('tokenable_id')
            ->unique()
            ->flip();

        return $admins->map(function ($r) use ($activeDutyId, $activeTokenUserIds, $officialWa, $officialDisplay) {
            $lid = $r->legacy_id ?: (string) $r->id;
            $isActive = $lid === $activeDutyId;
            return [
                'id' => $lid,
                'name' => $r->display_name,
                'phoneDisplay' => $officialDisplay,
                'waNumber' => $officialWa,
                'role' => 'Admin JASA KARTA',
                'specialty' => $r->specialty,
                'isConnected' => $isActive && ($activeTokenUserIds->has($r->id) || $activeTokenUserIds->count() > 0),
                'available' => $isActive,
                'isActiveDuty' => $isActive,
            ];
        })->sortByDesc('isActiveDuty')->values()->all();
    }

    public static function getBotConfig(): array
    {
        $map = ApplicationSetting::pluck('value', 'key');
        $customFaqs = json_decode($map['custom_faqs'] ?? '[]', true);
        if (!is_array($customFaqs)) {
            $customFaqs = [];
        }
        return [
            'autoReplyEnabled' => ($map['auto_reply_enabled'] ?? '1') !== '0',
            'botName' => $map['bot_name'] ?? 'Bot Asisten JASA KARTA',
            'welcomeMessage' => $map['welcome_message'] ?? 'Sampurasun! Saya Bot Asisten JASA KARTA Kecamatan Cikancung.',
            'customFaqs' => $customFaqs,
        ];
    }

    public static function buildSatisfactionAnalytics(): array
    {
        $orderReviews = Review::with('order')->orderByDesc('id')->get();
        $manualRatings = ServiceRating::orderByDesc('id')->get();

        $services = Service::orderBy('sort_order')->get();
        if ($services->isEmpty()) {
            $services = collect(JaskarCatalog::services())->map(fn ($s) => (object) [
                'legacy_id' => $s['id'],
                'name' => $s['name'],
                'category_name' => $s['category'],
                'accent_color' => $s['accentColor'],
            ]);
        }

        $buckets = [];
        foreach ($services as $srv) {
            $sid = $srv->legacy_id;
            $buckets[$sid] = [
                'serviceId' => $sid,
                'serviceName' => $srv->name,
                'category' => $srv->category_name,
                'accentColor' => $srv->accent_color,
                'totalCount' => 0,
                'hiddenCount' => 0,
                'ratingSum' => 0,
                'avgRating' => 0,
                'ratingCounts' => [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0],
            ];
        }

        $overallCounts = [1 => 0, 2 => 0, 3 => 0, 4 => 0, 5 => 0];
        $overallSum = 0;
        $overallTotal = 0;

        $accumulate = function ($entry, ?string $serviceId, ?string $serviceName, ?string $packageLabel) use (&$buckets, &$overallCounts, &$overallSum, &$overallTotal) {
            $bucketKey = null;
            if ($serviceId && isset($buckets[$serviceId])) {
                $bucketKey = $serviceId;
            } else {
                $needle = strtolower((string) ($serviceName ?: $packageLabel ?: ''));
                foreach ($buckets as $k => $b) {
                    if ($needle !== '' && str_contains($needle, strtolower($b['serviceName']))) {
                        $bucketKey = $k;
                        break;
                    }
                }
            }

            if ($entry->status === 'hidden') {
                if ($bucketKey) {
                    $buckets[$bucketKey]['hiddenCount']++;
                }
                return;
            }

            $r = (int) $entry->rating;
            if ($r >= 1 && $r <= 5) {
                $overallCounts[$r]++;
                $overallSum += $r;
                $overallTotal++;
                if ($bucketKey) {
                    $buckets[$bucketKey]['ratingCounts'][$r]++;
                    $buckets[$bucketKey]['ratingSum'] += $r;
                    $buckets[$bucketKey]['totalCount']++;
                }
            }
        };

        foreach ($orderReviews as $rev) {
            $accumulate($rev, $rev->order?->service_id, $rev->order?->service_name, $rev->package_label);
        }
        foreach ($manualRatings as $sr) {
            $accumulate($sr, $sr->service_id, $sr->service_name, $sr->service_name);
        }

        $serviceSatisfaction = array_values(array_map(function ($b) {
            $b['avgRating'] = $b['totalCount'] > 0 ? round($b['ratingSum'] / $b['totalCount'], 2) : 0;
            unset($b['ratingSum']);
            return $b;
        }, $buckets));

        return [
            'orderReviews' => $orderReviews,
            'manualRatings' => $manualRatings,
            'serviceSatisfaction' => $serviceSatisfaction,
            'overallRatingCounts' => $overallCounts,
            'combinedTotal' => $overallTotal,
            'combinedAvgRating' => $overallTotal > 0 ? round($overallSum / $overallTotal, 2) : 0,
        ];
    }

    public static function generateCustomerBotReply(string $rawText): array
    {
        $text = trim($rawText);
        $q = strtolower($text);
        $cfg = self::getBotConfig();

        if (preg_match('/JK-\d{4}-\d{4}/i', $text, $m)) {
            $code = strtoupper($m[0]);
            $ord = Order::whereRaw('UPPER(ticket_code) = ?', [$code])->first();
            if ($ord) {
                return [
                    'reply' => implode("\n", [
                        "📋 *Status Tiket {$ord->ticket_code}*",
                        "• Layanan: {$ord->package_label}",
                        "• Status Saat Ini: *{$ord->status}*",
                        "• Jadwal: {$ord->schedule_date}, {$ord->schedule_time} WIB",
                        $ord->assigned_member_name
                            ? "• Petugas: {$ord->assigned_member_name} ({$ord->assigned_member_phone})"
                            : "• Petugas: Sedang dikoordinasikan oleh Admin",
                    ]),
                    'matchedType' => 'ticket',
                    'ticketCode' => $ord->ticket_code,
                ];
            }
            return [
                'reply' => "Nomor tiket *{$code}* belum ditemukan di sistem. Pastikan format tiket benar atau hubungi Admin Resmi JASKAR (WA: 0851-9932-4870 / 6285199324870).",
                'matchedType' => 'ticket_not_found',
            ];
        }

        foreach ($cfg['customFaqs'] as $faq) {
            $keywords = array_filter(array_map(fn ($k) => strtolower(trim($k)), explode(',', $faq['keyword'] ?? '')));
            foreach ($keywords as $kw) {
                if (str_contains($q, $kw)) {
                    return ['reply' => $faq['answer'] ?? '', 'matchedType' => 'faq'];
                }
            }
        }

        $services = JaskarCatalog::services();
        foreach ($services as $s) {
            $words = preg_split('/\s+/', strtolower($s['name'] . ' ' . $s['category']));
            $matched = str_contains($q, strtolower($s['name']));
            if (!$matched) {
                foreach ($words as $w) {
                    if (strlen($w) >= 4 && str_contains($q, $w)) {
                        $matched = true;
                        break;
                    }
                }
            }
            if ($matched) {
                $satData = self::buildSatisfactionAnalytics()['serviceSatisfaction'];
                $sat = collect($satData)->firstWhere('serviceId', $s['id']);
                $ratingInfo = ($sat && $sat['totalCount'] > 0)
                    ? "⭐ Kepuasan pelanggan: {$sat['avgRating']}/5 ({$sat['totalCount']} penilaian)"
                    : "⭐ Layanan resmi Karang Taruna Cikancung";
                return [
                    'reply' => implode("\n", [
                        "✅ *{$s['name']}* ({$s['category']})",
                        $s['desc'],
                        "⏱️ Estimasi: {$s['duration']}",
                        $ratingInfo,
                        "Klik kartu layanan ini di Beranda untuk melihat paket & mulai pemesanan.",
                    ]),
                    'matchedType' => 'service',
                ];
            }
        }

        if (str_contains($q, 'rating') || str_contains($q, 'kepuasan') || str_contains($q, 'ulasan') || str_contains($q, 'bintang')) {
            $sat = self::buildSatisfactionAnalytics();
            $top = collect($sat['serviceSatisfaction'])->filter(fn ($s) => $s['totalCount'] > 0)->sortByDesc('avgRating')->take(3);
            $lines = [
                "⭐ *Statistik Kepuasan Pelanggan JASA KARTA*",
                "Rata-rata keseluruhan: *{$sat['combinedAvgRating']} / 5.0 ★* ({$sat['combinedTotal']} penilaian).",
            ];
            if ($top->isNotEmpty()) {
                $lines[] = 'Layanan dengan rating terbaik:';
                foreach ($top as $s) {
                    $lines[] = "• {$s['serviceName']}: {$s['avgRating']} ★ ({$s['totalCount']} ulasan)";
                }
            }
            return ['reply' => implode("\n", $lines), 'matchedType' => 'satisfaction'];
        }

        if (str_contains($q, 'layanan') || str_contains($q, 'jasa') || str_contains($q, 'daftar') || str_contains($q, 'menu')) {
            $lines = ["📌 *Layanan Resmi JASA KARTA Cikancung:*"];
            foreach ($services as $i => $s) {
                $lines[] = ($i + 1) . ". {$s['name']} ({$s['category']})";
            }
            $lines[] = "\nSilakan ketik nama layanan atau pilih langsung di halaman Beranda.";
            return ['reply' => implode("\n", $lines), 'matchedType' => 'services_list'];
        }

        if (str_contains($q, 'admin') || str_contains($q, 'wa') || str_contains($q, 'whatsapp') || str_contains($q, 'kontak') || str_contains($q, 'hubungi')) {
            return [
                'reply' => implode("\n", [
                    "📞 *Kontak Resmi Admin JASA KARTA (Terpusat):*",
                    "• Admin Resmi JASKAR — WA 0851-9932-4870 (https://wa.me/6285199324870)",
                    "• Admin Piket Harian: Ridwan Nur Rohman & Felipe Armando Siboro",
                    "Operasional setiap hari pukul 07.00 – 20.00 WIB.",
                ]),
                'matchedType' => 'admin_contacts',
            ];
        }

        return ['reply' => $cfg['welcomeMessage'], 'matchedType' => 'welcome'];
    }

    public static function generateAdminBotReply(string $rawText): array
    {
        $text = trim($rawText);
        $q = strtolower($text);
        $allOrders = Order::orderByDesc('id')->get();
        $allMembers = User::where('role', 'member')->orderBy('display_name')->get();
        $sat = self::buildSatisfactionAnalytics();

        $pending = $allOrders->filter(fn ($o) => in_array($o->status, ['Permintaan Masuk', 'Menunggu Konfirmasi', 'Pesanan Masuk'], true));
        $active = $allOrders->filter(fn ($o) => in_array($o->status, ['Mencari Anggota', 'Anggota Ditugaskan', 'Sedang Diproses'], true));
        $completed = $allOrders->filter(fn ($o) => $o->status === 'Selesai');
        $readyMembers = $allMembers->filter(fn ($m) => $m->status_avail === 'siap');

        if (preg_match('/JK-\d{4}-\d{4}/i', $text, $m)) {
            $code = strtoupper($m[0]);
            $ord = $allOrders->first(fn ($o) => strtoupper($o->ticket_code) === $code);
            if (!$ord) {
                return [
                    'reply' => "Tiket *{$code}* tidak ditemukan di database.",
                    'actions' => [['label' => 'Buka Daftar Pesanan', 'type' => 'nav', 'target' => 'orders']],
                ];
            }
            return [
                'reply' => implode("\n", [
                    "🎫 *Ringkasan Tiket {$ord->ticket_code}*",
                    "• Customer: {$ord->customer_name} ({$ord->customer_wa})",
                    "• Layanan: {$ord->package_label}",
                    "• Lokasi: {$ord->village} — {$ord->address}",
                    "• Jadwal: {$ord->schedule_date}, {$ord->schedule_time}",
                    "• Status: *{$ord->status}*",
                    $ord->assigned_member_name ? "• Pelaksana: {$ord->assigned_member_name} ({$ord->assigned_member_phone})" : "• Pelaksana: Belum ditugaskan",
                ]),
                'actions' => [['label' => "Kelola {$ord->ticket_code}", 'type' => 'open_order', 'orderId' => $ord->id]],
            ];
        }

        if (str_contains($q, 'rating') || str_contains($q, 'kepuasan') || str_contains($q, 'ulasan') || str_contains($q, 'bintang') || str_contains($q, 'layanan')) {
            $oc = $sat['overallRatingCounts'];
            $lines = [
                "⭐ *Analisis Kepuasan Pelanggan (1–5★) Semua Layanan*",
                "Total Penilaian: *{$sat['combinedTotal']}* | Rata-rata: *{$sat['combinedAvgRating']} ★*",
                "Distribusi: 5★({$oc[5]}) • 4★({$oc[4]}) • 3★({$oc[3]}) • 2★({$oc[2]}) • 1★({$oc[1]})",
                "",
            ];
            foreach ($sat['serviceSatisfaction'] as $s) {
                $lines[] = "• {$s['serviceName']}: " . ($s['totalCount'] > 0 ? "*{$s['avgRating']} ★* ({$s['totalCount']} data)" : "_Belum ada penilaian_");
            }
            return [
                'reply' => implode("\n", $lines),
                'actions' => [
                    ['label' => 'Buka Grafik Kepuasan Layanan', 'type' => 'nav', 'target' => 'reviews'],
                    ['label' => '+ Tambah Rating Layanan', 'type' => 'open_add_rating'],
                ],
            ];
        }

        if (str_contains($q, 'anggota') || str_contains($q, 'siap') || str_contains($q, 'petugas') || str_contains($q, 'tim')) {
            $lines = ["🟢 *Daftar Anggota Siap Bertugas ({$readyMembers->count()} dari {$allMembers->count()} total):*"];
            if ($readyMembers->isEmpty()) {
                $lines[] = 'Saat ini belum ada anggota berstatus Siap Bertugas.';
            } else {
                foreach ($readyMembers as $mem) {
                    $lines[] = "• *{$mem->display_name}* — {$mem->specialty} ({$mem->village}) | WA: {$mem->phone}";
                }
            }
            return [
                'reply' => implode("\n", $lines),
                'actions' => [['label' => 'Kelola Anggota', 'type' => 'nav', 'target' => 'members']],
            ];
        }

        if (str_contains($q, 'template') || str_contains($q, 'pesan wa') || str_contains($q, 'whatsapp')) {
            $sample = $pending->first() ?: $allOrders->first();
            $ticketText = $sample ? $sample->ticket_code : 'JK-2612-XXXX';
            $pkgText = $sample ? $sample->package_label : 'Layanan JASA KARTA';
            $custText = $sample ? $sample->customer_name : 'Pelanggan';
            $template = "Halo {$custText}, pesanan Anda dengan tiket *{$ticketText}* ({$pkgText}) sudah kami terima dan sedang kami koordinasikan petugas Karang Taruna Cikancung. Mohon ditunggu ya!";
            return [
                'reply' => "✍️ *Template Pesan WhatsApp Siap Kirim:*\n\n\"{$template}\"",
                'copyText' => $template,
                'actions' => $sample ? [['label' => "Kelola {$sample->ticket_code}", 'type' => 'open_order', 'orderId' => $sample->id]] : [],
            ];
        }

        $lines = [
            "📊 *Ringkasan Operasional JASA KARTA Saat Ini:*",
            "• Total Pesanan: *{$allOrders->count()}*",
            "• Menunggu Konfirmasi: *{$pending->count()}*",
            "• Dalam Proses / Penugasan: *{$active->count()}*",
            "• Selesai: *{$completed->count()}*",
            "• Anggota Siap Bertugas: *{$readyMembers->count()}*",
            "• Kepuasan Pelanggan: *{$sat['combinedAvgRating']} ★* ({$sat['combinedTotal']} rating)",
        ];
        $actions = [];
        if ($pending->isNotEmpty()) {
            $lines[] = "\n⏳ *Pesanan Butuh Konfirmasi Admin:*";
            foreach ($pending->take(3) as $o) {
                $lines[] = "• {$o->ticket_code} — {$o->customer_name} ({$o->package_label})";
            }
            $first = $pending->first();
            $actions[] = ['label' => "Kelola {$first->ticket_code}", 'type' => 'open_order', 'orderId' => $first->id];
        }
        $actions[] = ['label' => 'Lihat Semua Pesanan', 'type' => 'nav', 'target' => 'orders'];

        return ['reply' => implode("\n", $lines), 'actions' => $actions];
    }
}

