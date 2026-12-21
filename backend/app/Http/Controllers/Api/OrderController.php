<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderDetail;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\Review;
use App\Models\Service;
use App\Models\User;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class OrderController extends Controller
{
    public function index(Request $request)
    {
        $query = Order::query()->orderByDesc('id');
        if ($request->filled('status') && $request->query('status') !== 'Semua') {
            $query->where('status', $request->query('status'));
        }
        if ($request->filled('ticket')) {
            $needle = strtolower(trim((string) $request->query('ticket')));
            $query->whereRaw('LOWER(ticket_code) LIKE ?', ["%{$needle}%"]);
        }
        if ($request->filled('date')) {
            $query->where('schedule_date', $request->query('date'));
        }

        $includeInternal = JaskarHelper::isAdminRole($request->user('sanctum'));
        return response()->json(
            $query->get()->map(fn ($o) => JaskarHelper::hydrateOrder($o, $includeInternal))
        );
    }

    public function track(Request $request, string $ticketCode)
    {
        $code = strtoupper(trim($ticketCode));
        $order = Order::whereRaw('UPPER(ticket_code) = ?', [$code])->first();
        if (!$order) {
            return response()->json(['error' => "Tiket {$code} tidak ditemukan."], 404);
        }
        $includeInternal = JaskarHelper::isAdminRole($request->user('sanctum'));
        return response()->json(JaskarHelper::hydrateOrder($order, $includeInternal));
    }

    public function trackingStages(string $ticketCode)
    {
        $code = strtoupper(trim($ticketCode));
        $order = Order::with('histories')->whereRaw('UPPER(ticket_code) = ?', [$code])->first();
        if (!$order) {
            return response()->json(['error' => "Tiket {$code} tidak ditemukan."], 404);
        }
        return response()->json([
            'ticketCode' => $order->ticket_code,
            'status' => $order->status,
            'assignedMemberName' => $order->assigned_member_name,
            'assignedMemberPhone' => $order->assigned_member_phone,
            'history' => $order->histories,
        ]);
    }

    public function store(Request $request)
    {
        $customerName = trim((string) $request->input('customerName', ''));
        $customerWa = trim((string) $request->input('customerWa', ''));
        $address = trim((string) $request->input('address', ''));
        $category = trim((string) $request->input('category', ''));
        $packageLabel = trim((string) $request->input('packageLabel', ''));
        $scheduleDate = trim((string) $request->input('scheduleDate', ''));
        $scheduleTime = trim((string) $request->input('scheduleTime', ''));
        $description = trim((string) $request->input('description', ''));

        if (!$customerName || !$customerWa || !$address || !$category || !$packageLabel || !$scheduleDate || !$scheduleTime || !$description) {
            return response()->json(['error' => 'Seluruh kolom wajib (*) harus diisi.'], 400);
        }

        $waDigits = preg_replace('/\D/', '', $customerWa);
        if (strlen($waDigits) < 10 || strlen($waDigits) > 15) {
            return response()->json(['error' => 'Nomor WhatsApp harus 10–15 digit.'], 400);
        }

        $rawLat = $request->input('latitude', $request->input('pickupLat'));
        $rawLng = $request->input('longitude', $request->input('pickupLng'));
        if ($rawLat === null || $rawLat === '' || $rawLng === null || $rawLng === '' || !is_numeric($rawLat) || !is_numeric($rawLng)) {
            return response()->json(['error' => 'Titik lokasi GPS (latitude & longitude) wajib diisi dengan koordinat yang valid.'], 422);
        }
        $latVal = round((float) $rawLat, 7);
        $lngVal = round((float) $rawLng, 7);
        if ($latVal < -90 || $latVal > 90 || $lngVal < -180 || $lngVal > 180 || ($latVal == 0.0 && $lngVal == 0.0)) {
            return response()->json(['error' => 'Koordinat lokasi tidak valid (latitude harus -90..90 dan longitude -180..180).'], 422);
        }

        $rawAccuracy = $request->input('accuracy');
        $accuracyVal = null;
        if ($rawAccuracy !== null && $rawAccuracy !== '') {
            if (!is_numeric($rawAccuracy) || (float) $rawAccuracy < 0 || (float) $rawAccuracy > 50000) {
                return response()->json(['error' => 'Nilai akurasi GPS tidak valid.'], 422);
            }
            $accuracyVal = round((float) $rawAccuracy, 2);
        }

        $formattedAddress = trim((string) ($request->input('formattedAddress', $request->input('formatted_address', $address))));
        $locationUpdatedAt = now();
        if ($request->filled('locationUpdatedAt') || $request->filled('location_updated_at')) {
            try {
                $locationUpdatedAt = \Illuminate\Support\Carbon::parse($request->input('locationUpdatedAt') ?: $request->input('location_updated_at'));
            } catch (\Throwable) {
                $locationUpdatedAt = now();
            }
        }

        $officialWaCfg = JaskarHelper::getOfficialWhatsappConfig();
        $targetAdminId = $request->input('preferredAdminId') ?: JaskarHelper::getActiveDutyAdminId();
        $adminRow = User::where('legacy_id', $targetAdminId)->where('role', 'admin')->first()
            ?: User::where('legacy_id', 'adm-ridwan')->first();

        $serviceId = $request->input('serviceId', 'srv-ojek');
        $serviceRow = Service::where('legacy_id', $serviceId)->first();
        $serviceDetails = $request->input('serviceDetails', []);
        if (!is_array($serviceDetails)) {
            $serviceDetails = [];
        }

        $chosenMethod = $request->input('paymentMethod') === 'QRIS' ? 'QRIS' : 'CASH';
        $paymentProofUrl = trim((string) $request->input('paymentProofUrl', ''));
        $totalAmount = (int) $request->input('totalAmount', 0);
        $paidNominal = (int) ($request->input('paidNominal', $totalAmount) ?: $totalAmount);
        $initialPayStatus = $chosenMethod === 'QRIS'
            ? ($paymentProofUrl !== '' ? 'Menunggu Verifikasi Admin' : 'Menunggu Pembayaran')
            : 'Menunggu Pembayaran Tunai';

        $destination = trim((string) $request->input('destination', ''));
        $village = trim((string) $request->input('village', 'Kecamatan Cikancung')) ?: 'Kecamatan Cikancung';
        $authUser = $request->user('sanctum');

        $order = DB::transaction(function () use (
            $authUser, $serviceRow, $customerName, $customerWa, $serviceId, $request,
            $category, $packageLabel, $village, $address, $destination, $serviceDetails,
            $scheduleDate, $scheduleTime, $description, $adminRow, $officialWaCfg, $chosenMethod,
            $initialPayStatus, $totalAmount, $paymentProofUrl, $paidNominal,
            $latVal, $lngVal, $accuracyVal, $formattedAddress, $locationUpdatedAt
        ) {
            $ticketCode = JaskarHelper::generateUniqueTicketCode();
            $mapsUrl = "https://www.google.com/maps?q={$latVal},{$lngVal}";

            $order = Order::create([
                'ticket_code' => $ticketCode,
                'user_id' => $authUser?->id,
                'service_fk_id' => $serviceRow?->id,
                'customer_name' => $customerName,
                'customer_wa' => $customerWa,
                'service_id' => $serviceId,
                'service_name' => $request->input('serviceName') ?: $category,
                'category' => $category,
                'package_id' => $request->input('packageId', 'pkg-custom'),
                'package_label' => $packageLabel,
                'village' => $village,
                'address' => $address,
                'destination' => $destination,
                'pickup_lat' => $latVal,
                'pickup_lng' => $lngVal,
                'pickup_map_url' => $mapsUrl,
                'latitude' => $latVal,
                'longitude' => $lngVal,
                'accuracy' => $accuracyVal,
                'formatted_address' => $formattedAddress,
                'location_updated_at' => $locationUpdatedAt,
                'service_details_json' => $serviceDetails,
                'schedule_date' => $scheduleDate,
                'schedule_time' => $scheduleTime,
                'description' => $description,
                'notes' => trim((string) $request->input('notes', '')),
                'photo_url' => trim((string) $request->input('photoUrl', '')),
                'status' => 'Permintaan Masuk',
                'admin_id' => $adminRow?->legacy_id ?? 'adm-ridwan',
                'admin_name' => $officialWaCfg['officialAdminName'] ?: ($adminRow?->display_name ?? 'Admin Resmi JASKAR'),
                'admin_wa' => $officialWaCfg['officialAdminWa'] ?: '6285199324870',
                'payment_method' => $chosenMethod,
                'payment_status' => $initialPayStatus,
                'quoted_price' => $totalAmount,
            ]);

            foreach ($serviceDetails as $k => $v) {
                if ($v !== null && $v !== '') {
                    OrderDetail::create([
                        'order_id' => $order->id,
                        'detail_key' => (string) $k,
                        'detail_value' => is_scalar($v) ? (string) $v : json_encode($v),
                    ]);
                }
            }

            $payNext = (Payment::max('id') ?? 0) + 1;
            $payTxCode = 'PAY-' . str_replace('JK-', '', $ticketCode) . '-' . str_pad((string) $payNext, 2, '0', STR_PAD_LEFT) . '-' . strtoupper(Str::random(4));
            Payment::create([
                'tx_code' => $payTxCode,
                'order_id' => $order->id,
                'ref_type' => 'order',
                'ref_code' => $ticketCode,
                'service_name' => $packageLabel,
                'customer_name' => $customerName,
                'customer_wa' => $customerWa,
                'service_fee' => $totalAmount,
                'total_amount' => $totalAmount,
                'method' => $chosenMethod,
                'status' => $initialPayStatus,
                'proof_url' => $paymentProofUrl,
                'paid_nominal' => $paidNominal,
            ]);

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Permintaan Masuk',
                'note' => 'Permintaan layanan berhasil dikirim, menunggu konfirmasi Admin (' . ($adminRow?->display_name ?? 'JASA KARTA') . ') melalui WhatsApp.',
                'actor_name' => $customerName,
                'created_at' => now(),
            ]);

            return $order;
        });

        $destText = $destination !== '' ? " → {$destination}" : '';
        JaskarHelper::addNotification(
            "Pesanan Baru ({$order->ticket_code})",
            "{$packageLabel} untuk {$customerName}{$destText} masuk ke Admin " . ($adminRow?->display_name ?? 'Ridwan Nur Rohman') . '.',
            'pesanan',
            $order->ticket_code
        );
        JaskarHelper::addAdminChatNote(
            "Pesanan baru {$order->ticket_code} ({$packageLabel}) atas nama {$customerName} di {$village}" .
            ($destination !== '' ? " (Tujuan: {$destination})" : '') .
            ' masuk ke Admin Piket ' . ($adminRow?->display_name ?? 'Ridwan Nur Rohman') . '.'
        );

        return response()->json(JaskarHelper::hydrateOrder($order, false), 201);
    }

    public function cancel(Request $request, int $id)
    {
        $order = Order::find($id);
        if (!$order) {
            return response()->json(['error' => 'Pesanan tidak ditemukan.'], 404);
        }
        if (!in_array($order->status, ['Permintaan Masuk', 'Pesanan Masuk', 'Menunggu Konfirmasi', 'Mencari Anggota'], true)) {
            return response()->json(['error' => 'Pesanan yang sudah ditugaskan/diproses tidak dapat dibatalkan.'], 400);
        }

        DB::transaction(function () use ($order) {
            $order->update(['status' => 'Dibatalkan']);
            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Dibatalkan',
                'note' => 'Dibatalkan oleh pelanggan.',
                'actor_name' => $order->customer_name,
                'created_at' => now(),
            ]);
        });

        JaskarHelper::addNotification(
            "Pesanan {$order->ticket_code} Dibatalkan",
            "Tiket {$order->ticket_code} telah dibatalkan.",
            'pesanan',
            $order->ticket_code
        );

        return response()->json(
            JaskarHelper::hydrateOrder($order->fresh(), JaskarHelper::isAdminRole($request->user('sanctum')))
        );
    }

    public function storeReview(Request $request, ?int $id = null)
    {
        $ticketCode = strtoupper(trim((string) $request->input('ticketCode', '')));
        $rating = (int) $request->input('rating', 0);

        $order = $id
            ? Order::find($id)
            : Order::whereRaw('UPPER(ticket_code) = ?', [$ticketCode])->first();

        if (!$order) {
            return response()->json(['error' => $ticketCode ? "Tiket {$ticketCode} tidak ditemukan." : 'Pesanan tidak ditemukan.'], 404);
        }
        if ($rating < 1 || $rating > 5) {
            return response()->json(['error' => 'Nomor tiket dan rating 1–5 bintang wajib diisi.'], 400);
        }
        if ($order->status !== 'Selesai') {
            return response()->json(['error' => 'Ulasan hanya dapat dikirim setelah layanan berstatus Selesai.'], 400);
        }
        if (Review::where('order_id', $order->id)->exists()) {
            return response()->json(['error' => "Ulasan untuk tiket {$order->ticket_code} sudah pernah dikirim."], 409);
        }

        $review = DB::transaction(function () use ($order, $rating, $request) {
            $rev = Review::create([
                'order_id' => $order->id,
                'ticket_code' => $order->ticket_code,
                'customer_name' => $order->customer_name,
                'package_label' => $order->package_label,
                'assigned_member_id' => $order->assigned_member_id ?? '',
                'assigned_member_name' => $order->assigned_member_name ?? '',
                'rating' => $rating,
                'comment' => trim((string) $request->input('comment', '')),
                'feedback' => trim((string) $request->input('feedback', '')),
                'photo_url' => trim((string) $request->input('photoUrl', '')),
                'status' => 'approved',
            ]);

            OrderStatusHistory::create([
                'order_id' => $order->id,
                'status' => 'Penilaian Customer',
                'note' => "Customer memberi rating {$rating}/5 bintang.",
                'actor_name' => $order->customer_name,
                'created_at' => now(),
            ]);

            return $rev;
        });

        JaskarHelper::addNotification(
            "Ulasan Baru ({$order->ticket_code})",
            "{$order->customer_name} memberikan rating {$rating}/5 untuk {$order->package_label}.",
            'pesanan',
            $order->ticket_code
        );

        return response()->json($review, 201);
    }
}

