<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CustomRequest;
use App\Models\Order;
use App\Models\Payment;
use App\Models\PpobFavorite;
use App\Models\PpobTransaction;
use App\Support\JaskarCatalog;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PpobAndCustomController extends Controller
{
    public function ppobTransactions()
    {
        return response()->json(PpobTransaction::orderByDesc('id')->limit(50)->get());
    }

    public function createPpobTransaction(Request $request)
    {
        $cleanTarget = preg_replace('/\s+/', '', (string) $request->input('targetNumber', ''));
        if (strlen($cleanTarget) < 6 || strlen($cleanTarget) > 20) {
            return response()->json(['error' => 'Nomor HP / ID Pelanggan PLN tidak valid (6–20 karakter).'], 400);
        }

        $productId = (string) $request->input('productId', '');
        $product = collect(JaskarCatalog::pulsaProducts())->firstWhere('id', $productId);
        if (!$product) {
            return response()->json(['error' => 'Produk JASKAR PULSA tidak ditemukan.'], 400);
        }

        $nextPpob = (PpobTransaction::withTrashed()->max('id') ?? 0) + 1;
        $txCode = 'JKP-' . date('ym') . '-' . str_pad((string) $nextPpob, 4, '0', STR_PAD_LEFT);
        $margin = max(0, (int) $product['price'] - (int) $product['baseCost']);
        $paymentMethod = (string) $request->input('paymentMethod', 'QRIS');
        $initialStatus = $paymentMethod === 'Tunai / COD' ? 'Menunggu Konfirmasi' : 'Menunggu Pembayaran';

        $created = PpobTransaction::create([
            'tx_code' => $txCode,
            'category' => (string) ($request->input('category') ?: $product['category']),
            'operator' => trim((string) ($request->input('operator') ?: 'Umum')),
            'target_number' => $cleanTarget,
            'product_id' => $product['id'],
            'product_name' => $product['name'],
            'base_cost' => $product['baseCost'],
            'sell_price' => $product['price'],
            'margin' => $margin,
            'payment_method' => $paymentMethod,
            'status' => $initialStatus,
            'customer_name' => trim((string) ($request->input('customerName') ?: 'Warga Cikancung')),
            'customer_wa' => trim((string) $request->input('customerWa', '')),
        ]);

        JaskarHelper::addNotification(
            "Transaksi JASKAR PULSA ({$txCode})",
            "{$product['name']} untuk {$cleanTarget} ({$initialStatus}).",
            'pesanan',
            $txCode
        );

        return response()->json($created, 201);
    }

    public function ppobFavorites()
    {
        return response()->json(PpobFavorite::orderByDesc('id')->limit(20)->get());
    }

    public function savePpobFavorite(Request $request)
    {
        $label = trim((string) $request->input('label', ''));
        $targetNumber = trim((string) $request->input('targetNumber', ''));
        if ($label === '' || $targetNumber === '') {
            return response()->json(['error' => 'Nama label dan nomor wajib diisi.'], 400);
        }

        $fav = PpobFavorite::create([
            'label' => $label,
            'target_number' => $targetNumber,
            'operator' => trim((string) $request->input('operator', '')),
        ]);
        return response()->json($fav, 201);
    }

    public function deletePpobFavorite(int $id)
    {
        PpobFavorite::where('id', $id)->delete();
        return response()->json(['ok' => true]);
    }

    public function customRequests(Request $request)
    {
        if ($request->filled('code')) {
            $code = strtoupper(trim((string) $request->query('code')));
            $row = CustomRequest::whereRaw('UPPER(request_code) = ?', [$code])->first();
            return response()->json($row ? [JaskarHelper::hydrateCustomRequest($row)] : []);
        }
        $rows = CustomRequest::orderByDesc('id')->limit(50)->get()->map(fn ($r) => JaskarHelper::hydrateCustomRequest($r));
        return response()->json($rows);
    }

    public function createCustomRequest(Request $request)
    {
        $customerName = trim((string) $request->input('customerName', ''));
        $customerWa = trim((string) $request->input('customerWa', ''));
        $serviceType = trim((string) $request->input('serviceType', ''));
        $description = trim((string) $request->input('description', ''));
        $address = trim((string) $request->input('address', ''));
        $scheduleDate = trim((string) $request->input('scheduleDate', ''));
        $scheduleTime = trim((string) $request->input('scheduleTime', ''));

        if (!$customerName || !$customerWa || !$serviceType || !$description || !$address || !$scheduleDate || !$scheduleTime) {
            return response()->json(['error' => 'Seluruh kolom wajib Jasa Lainnya harus diisi.'], 400);
        }

        $nextReq = (CustomRequest::withTrashed()->max('id') ?? 0) + 1;
        $requestCode = 'JKL-' . date('ym') . '-' . str_pad((string) $nextReq, 4, '0', STR_PAD_LEFT);
        $now = now()->toIso8601String();

        $created = CustomRequest::create([
            'request_code' => $requestCode,
            'customer_name' => $customerName,
            'customer_wa' => $customerWa,
            'service_type' => $serviceType,
            'description' => $description,
            'address' => $address,
            'schedule_date' => $scheduleDate,
            'schedule_time' => $scheduleTime,
            'budget_estimate' => trim((string) $request->input('budgetEstimate', '')),
            'photo_url' => trim((string) $request->input('photoUrl', '')),
            'status' => 'Menunggu Konfirmasi Admin',
            'history_json' => [[
                'status' => 'Menunggu Konfirmasi Admin',
                'note' => 'Permintaan Jasa Lainnya dikirim oleh customer.',
                'actor' => $customerName,
                'at' => $now,
            ]],
        ]);

        JaskarHelper::addNotification(
            "Permintaan Jasa Lainnya ({$requestCode})",
            "{$serviceType} oleh {$customerName} — Menunggu Konfirmasi Admin.",
            'pesanan',
            $requestCode
        );

        return response()->json(JaskarHelper::hydrateCustomRequest($created), 201);
    }

    public function customerApproveCustomRequest(Request $request, int $id)
    {
        $existing = CustomRequest::find($id);
        if (!$existing) {
            return response()->json(['error' => 'Permintaan tidak ditemukan.'], 404);
        }
        $approved = (bool) $request->input('approved', false);
        $history = is_array($existing->history_json) ? $existing->history_json : [];
        $nextStatus = $approved ? 'Pesanan Dikonfirmasi' : 'Ditolak atau Dibatalkan';
        $totalQuoted = number_format((int) $existing->quoted_price + (int) $existing->extra_fee, 0, ',', '.');
        $history[] = [
            'status' => $nextStatus,
            'note' => $approved
                ? "Customer menyetujui biaya Rp {$totalQuoted}."
                : 'Customer membatalkan permintaan.',
            'actor' => $existing->customer_name,
            'at' => now()->toIso8601String(),
        ];

        $existing->update([
            'customer_approved' => $approved,
            'status' => $nextStatus,
            'history_json' => $history,
        ]);

        JaskarHelper::addNotification(
            "Persetujuan Customer ({$existing->request_code})",
            "{$existing->customer_name}: {$nextStatus}.",
            'pesanan',
            $existing->request_code
        );

        return response()->json(JaskarHelper::hydrateCustomRequest($existing->fresh()));
    }

    public function submitPayment(Request $request)
    {
        $refCode = trim((string) $request->input('refCode', ''));
        if ($refCode === '') {
            return response()->json(['error' => 'Kode pesanan/transaksi wajib diisi.'], 400);
        }
        $chosenMethod = $request->input('method') === 'QRIS' ? 'QRIS' : 'CASH';
        $proofUrl = trim((string) $request->input('proofUrl', ''));
        if ($chosenMethod === 'QRIS' && $proofUrl === '') {
            return response()->json(['error' => 'Bukti pembayaran QRIS wajib diunggah.'], 400);
        }

        $serviceFee = (int) $request->input('serviceFee', 0);
        $extraFee = (int) $request->input('extraFee', 0);
        $deliveryFee = (int) $request->input('deliveryFee', 0);
        $discount = (int) $request->input('discount', 0);
        $totalAmount = max(0, $serviceFee + $extraFee + $deliveryFee - $discount);
        $paidNominal = (int) $request->input('paidNominal', 0);
        $nextStatus = $chosenMethod === 'QRIS' ? 'Menunggu Verifikasi Admin' : 'Menunggu Pembayaran Tunai';

        $existing = Payment::where('ref_code', $refCode)->orderByDesc('id')->first();
        if ($existing && $existing->status !== 'Lunas') {
            $existing->update([
                'method' => $chosenMethod,
                'status' => $nextStatus,
                'proof_url' => $proofUrl ?: $existing->proof_url,
                'paid_nominal' => $paidNominal ?: ($totalAmount ?: $existing->total_amount),
                'service_fee' => $serviceFee ?: $existing->service_fee,
                'extra_fee' => $extraFee ?: $existing->extra_fee,
                'delivery_fee' => $deliveryFee ?: $existing->delivery_fee,
                'discount' => $discount ?: $existing->discount,
                'total_amount' => $totalAmount ?: $existing->total_amount,
            ]);
            $saved = $existing->fresh();
        } else {
            $nextPay = (Payment::withTrashed()->max('id') ?? 0) + 1;
            $txCode = 'PAY-' . substr((string) time(), -5) . '-' . str_pad((string) $nextPay, 3, '0', STR_PAD_LEFT) . '-' . strtoupper(Str::random(4));
            $order = Order::where('ticket_code', $refCode)->first();
            $saved = Payment::create([
                'tx_code' => $txCode,
                'order_id' => $order?->id,
                'ref_type' => (string) $request->input('refType', 'order'),
                'ref_code' => $refCode,
                'service_name' => (string) $request->input('serviceName', 'Layanan JASA KARTA'),
                'customer_name' => (string) $request->input('customerName', 'Warga Cikancung'),
                'customer_wa' => (string) $request->input('customerWa', ''),
                'service_fee' => $serviceFee,
                'extra_fee' => $extraFee,
                'delivery_fee' => $deliveryFee,
                'discount' => $discount,
                'total_amount' => $totalAmount,
                'method' => $chosenMethod,
                'status' => $nextStatus,
                'proof_url' => $proofUrl,
                'paid_nominal' => $paidNominal ?: $totalAmount,
            ]);
        }

        Order::where('ticket_code', $refCode)->update([
            'payment_method' => $chosenMethod,
            'payment_status' => $nextStatus,
        ]);

        JaskarHelper::addNotification(
            $chosenMethod === 'QRIS' ? "Bukti QRIS Diunggah ({$refCode})" : "Pembayaran CASH ({$refCode})",
            $chosenMethod === 'QRIS'
                ? 'Pembayaran Anda sedang diperiksa oleh admin. Mohon menunggu konfirmasi.'
                : 'Pembayaran tunai langsung kepada petugas.',
            'pesanan',
            $refCode
        );

        return response()->json($saved, 201);
    }
}

