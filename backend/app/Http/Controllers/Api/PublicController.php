<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Review;
use App\Models\Service;
use App\Models\ServiceRating;
use App\Models\User;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PublicController extends Controller
{
    public function health()
    {
        try {
            DB::select('SELECT 1');
            return response()->json([
                'ok' => true,
                'service' => 'JASA KARTA API (Laravel)',
                'database' => 'connected',
                'driver' => config('database.default'),
                'timestamp' => now()->toIso8601String(),
            ]);
        } catch (\Throwable $e) {
            Log::error('Healthcheck database failure: ' . $e->getMessage());
            return response()->json([
                'ok' => false,
                'service' => 'JASA KARTA API (Laravel)',
                'database' => 'disconnected',
                'error' => 'Database connection failed',
                'timestamp' => now()->toIso8601String(),
            ], 503);
        }
    }

    public function stats()
    {
        return response()->json([
            'totalServices' => Service::where('available', true)->count() ?: 12,
            'totalOrders' => Order::count(),
            'completedOrders' => Order::where('status', 'Selesai')->count(),
            'approvedReviews' => Review::where('status', 'approved')->count() + ServiceRating::where('status', 'approved')->count(),
            'activeMembers' => User::where('role', 'member')->where('status_avail', 'siap')->count(),
        ]);
    }

    public function admins()
    {
        return response()->json(JaskarHelper::getDutyAdminsWithStatus());
    }

    public function services(Request $request)
    {
        $query = Service::with(['category', 'packages'])->orderBy('sort_order');
        if ($request->filled('category')) {
            $query->where('category_name', $request->query('category'));
        }
        $rows = $query->get()->map(function ($s) {
            return [
                'id' => $s->legacy_id,
                'dbId' => $s->id,
                'name' => $s->name,
                'category' => $s->category_name,
                'theme' => $s->theme,
                'accentColor' => $s->accent_color,
                'basePrice' => $s->base_price,
                'duration' => $s->duration,
                'available' => (bool) $s->available,
                'desc' => $s->description,
                'facilities' => $s->facilities_json ?? [],
                'terms' => $s->terms_json ?? [],
                'variants' => $s->packages->map(fn ($p) => [
                    'id' => $p->legacy_id,
                    'name' => $p->name,
                    'eta' => $p->eta,
                    'price' => $p->price,
                ])->values(),
            ];
        });

        return response()->json($rows);
    }

    public function showService(string $id)
    {
        $s = Service::with(['category', 'packages'])
            ->where('legacy_id', $id)
            ->orWhere('id', is_numeric($id) ? (int) $id : -1)
            ->first();

        if (!$s) {
            return response()->json(['error' => 'Layanan tidak ditemukan.'], 404);
        }

        return response()->json([
            'id' => $s->legacy_id,
            'dbId' => $s->id,
            'name' => $s->name,
            'category' => $s->category_name,
            'theme' => $s->theme,
            'accentColor' => $s->accent_color,
            'basePrice' => $s->base_price,
            'duration' => $s->duration,
            'available' => (bool) $s->available,
            'desc' => $s->description,
            'facilities' => $s->facilities_json ?? [],
            'terms' => $s->terms_json ?? [],
            'variants' => $s->packages->map(fn ($p) => [
                'id' => $p->legacy_id,
                'name' => $p->name,
                'eta' => $p->eta,
                'price' => $p->price,
            ])->values(),
        ]);
    }

    public function publicReviews()
    {
        $orderRevs = Review::where('status', 'approved')->orderByDesc('id')->get()->map(fn ($r) => [
            'id' => 'ord-' . $r->id,
            'ticket_code' => $r->ticket_code,
            'customer_name' => $r->customer_name,
            'package_label' => $r->package_label,
            'assigned_member_name' => $r->assigned_member_name,
            'rating' => $r->rating,
            'comment' => $r->comment ?? '',
            'feedback' => $r->feedback ?? '',
            'photo_url' => $r->photo_url ?? '',
            'admin_reply' => $r->admin_reply ?? '',
            'created_at' => $r->created_at?->toIso8601String(),
        ]);

        $srvRevs = ServiceRating::where('status', 'approved')->orderByDesc('id')->get()->map(fn ($s) => [
            'id' => 'srv-' . $s->id,
            'ticket_code' => 'Survei Layanan',
            'customer_name' => $s->customer_name,
            'package_label' => $s->service_name,
            'assigned_member_name' => '',
            'rating' => $s->rating,
            'comment' => $s->comment ?? '',
            'feedback' => '',
            'photo_url' => '',
            'admin_reply' => '',
            'created_at' => $s->created_at?->toIso8601String(),
        ]);

        $combined = $orderRevs->concat($srvRevs)->sortByDesc('created_at')->values();
        return response()->json($combined);
    }

    public function botConfig()
    {
        $cfg = JaskarHelper::getBotConfig();
        return response()->json([
            'autoReplyEnabled' => $cfg['autoReplyEnabled'],
            'botName' => $cfg['botName'],
            'welcomeMessage' => $cfg['welcomeMessage'],
        ]);
    }

    public function botChat(Request $request)
    {
        $message = trim((string) $request->input('message', ''));
        if ($message === '') {
            return response()->json(['error' => 'Pesan tidak boleh kosong.'], 400);
        }
        $res = JaskarHelper::generateCustomerBotReply($message);
        return response()->json(array_merge([
            'ok' => true,
            'botName' => JaskarHelper::getBotConfig()['botName'],
            'timestamp' => now()->toIso8601String(),
        ], $res));
    }

    public function paymentConfig()
    {
        return response()->json(JaskarHelper::getPaymentConfig());
    }

    public function publicConfig()
    {
        return response()->json(JaskarHelper::getOfficialWhatsappConfig());
    }

    public function upload(Request $request)
    {
        if ($request->hasFile('file')) {
            $request->validate(['file' => 'required|image|mimes:png,jpg,jpeg,webp|max:5120']);
            $path = $request->file('file')->store('uploads', 'public');
            return response()->json(['url' => url('/storage/' . $path)], 201);
        }

        $dataUrl = $request->input('dataUrl');
        $filename = $request->input('filename', 'lampiran');
        if (!is_string($dataUrl) || !preg_match('/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i', $dataUrl, $m)) {
            return response()->json(['error' => 'Format gambar harus PNG, JPG, atau WebP.'], 400);
        }

        $ext = strtolower($m[1]) === 'jpeg' ? 'jpg' : strtolower($m[1]);
        $binary = base64_decode($m[2], true);
        if ($binary === false || strlen($binary) > 5 * 1024 * 1024) {
            return response()->json(['error' => 'Ukuran gambar maksimal 5 MB.'], 400);
        }

        $safeBase = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', (string) $filename), 0, 24) ?: 'foto';
        $outName = 'uploads/' . time() . '-' . Str::random(8) . '-' . $safeBase . '.' . $ext;
        Storage::disk('public')->put($outName, $binary);

        return response()->json(['url' => url('/storage/' . $outName)], 201);
    }
}

