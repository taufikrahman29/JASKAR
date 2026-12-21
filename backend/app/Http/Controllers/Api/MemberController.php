<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MemberProfile;
use App\Models\Order;
use App\Models\Payment;
use App\Models\WillingnessRequest;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;

class MemberController extends Controller
{
    public function dashboard(Request $request)
    {
        $user = $request->user();
        $legacyId = $user->legacy_id ?: (string) $user->id;

        $requests = WillingnessRequest::with('order')
            ->where('member_id', $legacyId)
            ->orderByDesc('id')
            ->get()
            ->filter(fn ($w) => $w->order !== null)
            ->map(function ($w) {
                $o = $w->order;
                return [
                    'id' => $w->id,
                    'order_id' => $w->order_id,
                    'response' => $w->response,
                    'note' => $w->note ?? '',
                    'requested_by' => $w->requested_by,
                    'updated_at' => $w->updated_at?->toIso8601String(),
                    'ticket_code' => $o->ticket_code,
                    'customer_name' => $o->customer_name,
                    'package_label' => $o->package_label,
                    'category' => $o->category,
                    'village' => $o->village,
                    'address' => $o->address,
                    'schedule_date' => $o->schedule_date,
                    'schedule_time' => $o->schedule_time,
                    'description' => $o->description,
                    'status' => $o->status,
                ];
            })->values();

        $assignments = Order::where('assigned_member_id', $legacyId)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($o) => JaskarHelper::hydrateOrder($o, false));

        return response()->json([
            'member' => $user->toFrontendArray(),
            'requests' => $requests,
            'assignments' => $assignments,
        ]);
    }

    public function toggleAvailability(Request $request)
    {
        $user = $request->user();
        $available = (bool) $request->input('available', false);
        $nextStatus = $available ? 'siap' : 'tidak_tersedia';

        $user->update([
            'status_avail' => $nextStatus,
            'available' => $available,
        ]);
        MemberProfile::where('user_id', $user->id)->update([
            'status_avail' => $nextStatus,
            'available' => $available,
        ]);

        return response()->json([
            'ok' => true,
            'available' => $available,
            'status_avail' => $nextStatus,
        ]);
    }

    public function respondToRequest(Request $request, int $orderId)
    {
        $user = $request->user();
        $legacyId = $user->legacy_id ?: (string) $user->id;
        $response = $request->input('response');
        $note = trim((string) $request->input('note', ''));

        if (!in_array($response, ['willing', 'declined'], true)) {
            return response()->json(['error' => 'Respons harus willing atau declined.'], 400);
        }

        $reqRow = WillingnessRequest::with('order')
            ->where('order_id', $orderId)
            ->where('member_id', $legacyId)
            ->first();

        if (!$reqRow) {
            return response()->json(['error' => 'Permintaan kesediaan tidak ditemukan.'], 404);
        }

        $reqRow->update([
            'response' => $response,
            'note' => $note,
        ]);

        $label = $response === 'willing' ? 'BERSEDIA' : 'TIDAK BERSEDIA';
        $ticketCode = $reqRow->order?->ticket_code ?? '';

        JaskarHelper::addNotification(
            "Respons Anggota ({$ticketCode})",
            "{$user->display_name} menyatakan {$label} menangani tiket {$ticketCode}.",
            'admin',
            $ticketCode
        );
        JaskarHelper::logActivity(
            $legacyId,
            $user->display_name,
            'RESPONS_ANGGOTA',
            $ticketCode,
            $label . ($note ? " — {$note}" : ''),
            $request->ip()
        );

        return response()->json(['ok' => true, 'response' => $response]);
    }

    public function confirmCash(Request $request, int $id)
    {
        $payment = Payment::find($id);
        if (!$payment) {
            return response()->json(['error' => 'Data pembayaran tidak ditemukan.'], 404);
        }
        $user = $request->user();
        $issueNote = trim((string) $request->input('issueNote', ''));
        $nextStatus = $issueNote !== '' ? 'Menunggu Konfirmasi Petugas' : 'Lunas';
        $nextNote = $issueNote !== ''
            ? "Laporan Petugas ({$user->display_name}): {$issueNote}"
            : "Uang tunai diterima oleh {$user->display_name}.";

        $payment->update([
            'status' => $nextStatus,
            'admin_note' => $nextNote,
            'cash_received_by' => $user->display_name,
            'cash_received_at' => now()->toIso8601String(),
        ]);

        Order::where('ticket_code', $payment->ref_code)->update(['payment_status' => $nextStatus]);

        JaskarHelper::addNotification(
            $nextStatus === 'Lunas' ? "Pembayaran Berhasil! ({$payment->ref_code})" : "Laporan Pembayaran Tunai ({$payment->ref_code})",
            $nextNote,
            'pesanan',
            $payment->ref_code
        );

        return response()->json($payment->fresh());
    }
}

