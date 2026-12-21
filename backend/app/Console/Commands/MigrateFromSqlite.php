<?php

namespace App\Console\Commands;

use App\Models\ActivityLog;
use App\Models\ApplicationSetting;
use App\Models\ChatMessage;
use App\Models\ChatThread;
use App\Models\CustomRequest;
use App\Models\MemberProfile;
use App\Models\Notification;
use App\Models\Order;
use App\Models\OrderAssignment;
use App\Models\OrderDetail;
use App\Models\OrderStatusHistory;
use App\Models\Payment;
use App\Models\PpobFavorite;
use App\Models\PpobTransaction;
use App\Models\Review;
use App\Models\Role;
use App\Models\Service;
use App\Models\ServiceRating;
use App\Models\User;
use App\Models\WillingnessRequest;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PDO;

class MigrateFromSqlite extends Command
{
    protected $signature = 'jaskar:migrate-sqlite {--path=../data/jaskar.db}';
    protected $description = 'Migrate all JASKAR data from legacy SQLite database to MySQL and verify row counts';

    public function handle(): int
    {
        $sqlitePath = base_path($this->option('path'));
        if (!file_exists($sqlitePath)) {
            $this->error("SQLite database not found at: {$sqlitePath}");
            return self::FAILURE;
        }

        $pdo = new PDO("sqlite:{$sqlitePath}");
        $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);

        $this->info("Connected to SQLite: {$sqlitePath}");
        $counts = [];

        // Clear existing migrated transactional tables safely before starting transaction (MySQL TRUNCATE is DDL)
        DB::statement('SET FOREIGN_KEY_CHECKS=0');
        ActivityLog::truncate();
        ApplicationSetting::truncate();
        ChatMessage::truncate();
        ChatThread::truncate();
        Notification::truncate();
        CustomRequest::withTrashed()->forceDelete();
        PpobFavorite::truncate();
        PpobTransaction::withTrashed()->forceDelete();
        Review::withTrashed()->forceDelete();
        Payment::withTrashed()->forceDelete();
        WillingnessRequest::truncate();
        OrderAssignment::truncate();
        OrderStatusHistory::truncate();
        OrderDetail::truncate();
        Order::withTrashed()->forceDelete();
        ServiceRating::withTrashed()->forceDelete();
        MemberProfile::truncate();
        User::withTrashed()->forceDelete();
        DB::statement('SET FOREIGN_KEY_CHECKS=1');

        DB::beginTransaction();
        try {

            $adminRoleId = Role::where('name', 'admin')->value('id');
            $memberRoleId = Role::where('name', 'member')->value('id');

            // 1. Users
            $sqliteUsers = $pdo->query('SELECT * FROM users')->fetchAll(PDO::FETCH_ASSOC);
            $userMap = [];
            foreach ($sqliteUsers as $u) {
                $isAdmin = $u['role'] === 'admin';
                $plainPass = $isAdmin
                    ? env('JASKAR_ADMIN_PASS', 'Ketuajaskar')
                    : env('JASKAR_MEMBER_PASS', 'JaskarAnggota#2026');

                $user = User::create([
                    'legacy_id' => $u['id'],
                    'username' => $u['username'],
                    'name' => $u['display_name'],
                    'display_name' => $u['display_name'],
                    'email' => $u['username'] . '@jaskar.local',
                    'password' => Hash::make($plainPass),
                    'role_id' => $isAdmin ? $adminRoleId : $memberRoleId,
                    'role' => $u['role'],
                    'phone' => $u['phone'] ?? '',
                    'wa_number' => $u['wa_number'] ?? '',
                    'unit' => $u['unit'] ?? '',
                    'specialty' => $u['specialty'] ?? '',
                    'village' => $u['village'] ?? 'Kecamatan Cikancung',
                    'avatar_url' => $u['avatar_url'] ?? '',
                    'status_avail' => $u['status_avail'] ?? 'siap',
                    'available' => (bool) ($u['available'] ?? 1),
                    'created_at' => $this->ts($u['created_at'] ?? null),
                    'updated_at' => $this->ts($u['created_at'] ?? null),
                ]);
                $userMap[$u['id']] = $user;

                if ($u['role'] === 'member') {
                    MemberProfile::create([
                        'user_id' => $user->id,
                        'unit' => $u['unit'] ?? 'Karang Taruna Cikancung',
                        'specialty' => $u['specialty'] ?? '',
                        'village' => $u['village'] ?? 'Kecamatan Cikancung',
                        'status_avail' => $u['status_avail'] ?? 'siap',
                        'available' => (bool) ($u['available'] ?? 1),
                    ]);
                }
            }
            $counts['users'] = [count($sqliteUsers), User::count()];

            // 2. Orders
            $serviceMap = Service::pluck('id', 'legacy_id')->toArray();
            $sqliteOrders = $pdo->query('SELECT * FROM orders ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            $orderMap = [];
            foreach ($sqliteOrders as $o) {
                $details = json_decode($o['service_details_json'] ?? '{}', true) ?: [];
                $order = new Order([
                    'ticket_code' => $o['ticket_code'],
                    'service_fk_id' => $serviceMap[$o['service_id']] ?? null,
                    'customer_name' => $o['customer_name'],
                    'customer_wa' => $o['customer_wa'],
                    'service_id' => $o['service_id'],
                    'service_name' => $o['service_name'],
                    'category' => $o['category'],
                    'package_id' => $o['package_id'],
                    'package_label' => $o['package_label'],
                    'village' => $o['village'],
                    'address' => $o['address'],
                    'destination' => $o['destination'] ?? '',
                    'pickup_lat' => $o['pickup_lat'] !== null && $o['pickup_lat'] !== '' ? (float) $o['pickup_lat'] : null,
                    'pickup_lng' => $o['pickup_lng'] !== null && $o['pickup_lng'] !== '' ? (float) $o['pickup_lng'] : null,
                    'pickup_map_url' => $o['pickup_map_url'] ?? '',
                    'service_details_json' => $details,
                    'schedule_date' => $o['schedule_date'],
                    'schedule_time' => $o['schedule_time'],
                    'description' => $o['description'],
                    'notes' => $o['notes'] ?? '',
                    'photo_url' => $o['photo_url'] ?? '',
                    'status' => $o['status'],
                    'admin_id' => $o['admin_id'] ?? '',
                    'admin_name' => $o['admin_name'] ?? '',
                    'admin_wa' => $o['admin_wa'] ?? '',
                    'assigned_member_id' => $o['assigned_member_id'] ?? '',
                    'assigned_member_name' => $o['assigned_member_name'] ?? '',
                    'assigned_member_unit' => $o['assigned_member_unit'] ?? '',
                    'assigned_member_phone' => $o['assigned_member_phone'] ?? '',
                    'vehicle_number' => $o['vehicle_number'] ?? '',
                    'trip_note' => $o['trip_note'] ?? '',
                    'internal_notes' => $o['internal_notes'] ?? '',
                    'payment_method' => $o['payment_method'] ?? 'CASH',
                    'payment_status' => $o['payment_status'] ?? 'Belum Memilih Pembayaran',
                    'quoted_price' => (int) ($o['quoted_price'] ?? 0),
                    'created_at' => $this->ts($o['created_at'] ?? null),
                    'updated_at' => $this->ts($o['updated_at'] ?? null),
                ]);
                $order->id = (int) $o['id'];
                $order->save();
                $orderMap[(int) $o['id']] = $order;

                foreach ($details as $k => $v) {
                    if ($v !== null && $v !== '') {
                        OrderDetail::create([
                            'order_id' => $order->id,
                            'detail_key' => (string) $k,
                            'detail_value' => is_scalar($v) ? (string) $v : json_encode($v),
                        ]);
                    }
                }

                if (!empty($o['assigned_member_id']) && isset($userMap[$o['assigned_member_id']])) {
                    OrderAssignment::create([
                        'order_id' => $order->id,
                        'member_user_id' => $userMap[$o['assigned_member_id']]->id,
                        'member_legacy_id' => $o['assigned_member_id'],
                        'status' => $o['status'] === 'Selesai' ? 'completed' : 'assigned',
                        'assigned_at' => $this->ts($o['updated_at'] ?? null),
                    ]);
                }
            }
            $counts['orders'] = [count($sqliteOrders), Order::count()];

            // 3. Order Status History
            $sqliteHist = $pdo->query('SELECT * FROM order_status_history ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteHist as $h) {
                if (!isset($orderMap[(int) $h['order_id']])) continue;
                OrderStatusHistory::create([
                    'order_id' => (int) $h['order_id'],
                    'status' => $h['status'],
                    'note' => $h['note'] ?? '',
                    'actor_name' => $h['actor_name'],
                    'created_at' => $this->ts($h['created_at'] ?? null),
                ]);
            }
            $counts['order_status_history'] = [count($sqliteHist), OrderStatusHistory::count()];

            // 4. Willingness Requests
            $sqliteWill = $pdo->query('SELECT * FROM willingness_requests ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteWill as $w) {
                if (!isset($orderMap[(int) $w['order_id']])) continue;
                WillingnessRequest::create([
                    'order_id' => (int) $w['order_id'],
                    'member_user_id' => isset($userMap[$w['member_id']]) ? $userMap[$w['member_id']]->id : null,
                    'member_id' => $w['member_id'],
                    'response' => $w['response'],
                    'note' => $w['note'] ?? '',
                    'requested_by' => $w['requested_by'],
                    'created_at' => $this->ts($w['updated_at'] ?? null),
                    'updated_at' => $this->ts($w['updated_at'] ?? null),
                ]);
            }
            $counts['willingness_requests'] = [count($sqliteWill), WillingnessRequest::count()];

            // 5. Reviews
            $sqliteRevs = $pdo->query('SELECT * FROM reviews ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteRevs as $r) {
                if (!isset($orderMap[(int) $r['order_id']])) continue;
                Review::create([
                    'order_id' => (int) $r['order_id'],
                    'ticket_code' => $r['ticket_code'],
                    'customer_name' => $r['customer_name'],
                    'package_label' => $r['package_label'],
                    'assigned_member_id' => $r['assigned_member_id'] ?? '',
                    'assigned_member_name' => $r['assigned_member_name'] ?? '',
                    'rating' => (int) $r['rating'],
                    'comment' => $r['comment'] ?? '',
                    'feedback' => $r['feedback'] ?? '',
                    'photo_url' => $r['photo_url'] ?? '',
                    'status' => $r['status'] ?? 'approved',
                    'admin_reply' => $r['admin_reply'] ?? '',
                    'followed_up' => (bool) ($r['followed_up'] ?? 0),
                    'moderated_by' => $r['moderated_by'] ?? '',
                    'created_at' => $this->ts($r['created_at'] ?? null),
                    'updated_at' => $this->ts($r['created_at'] ?? null),
                ]);
            }
            $counts['reviews'] = [count($sqliteRevs), Review::count()];

            // 6. Service Ratings
            $sqliteSr = $pdo->query('SELECT * FROM service_ratings ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteSr as $sr) {
                ServiceRating::create([
                    'service_fk_id' => $serviceMap[$sr['service_id']] ?? null,
                    'service_id' => $sr['service_id'],
                    'service_name' => $sr['service_name'],
                    'category' => $sr['category'],
                    'customer_name' => $sr['customer_name'],
                    'rating' => (int) $sr['rating'],
                    'comment' => $sr['comment'] ?? '',
                    'status' => $sr['status'] ?? 'approved',
                    'source' => $sr['source'] ?? 'admin',
                    'created_by' => $sr['created_by'] ?? '',
                    'created_at' => $this->ts($sr['created_at'] ?? null),
                    'updated_at' => $this->ts($sr['created_at'] ?? null),
                ]);
            }
            $counts['service_ratings'] = [count($sqliteSr), ServiceRating::count()];

            // 7. Payments
            $orderTicketMap = Order::pluck('id', 'ticket_code')->toArray();
            $sqlitePay = $pdo->query('SELECT * FROM payments ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqlitePay as $p) {
                Payment::create([
                    'tx_code' => $p['tx_code'],
                    'order_id' => $orderTicketMap[$p['ref_code']] ?? null,
                    'ref_type' => $p['ref_type'],
                    'ref_code' => $p['ref_code'],
                    'service_name' => $p['service_name'],
                    'customer_name' => $p['customer_name'],
                    'customer_wa' => $p['customer_wa'] ?? '',
                    'service_fee' => (int) ($p['service_fee'] ?? 0),
                    'extra_fee' => (int) ($p['extra_fee'] ?? 0),
                    'delivery_fee' => (int) ($p['delivery_fee'] ?? 0),
                    'discount' => (int) ($p['discount'] ?? 0),
                    'total_amount' => (int) ($p['total_amount'] ?? 0),
                    'method' => $p['method'] ?? 'CASH',
                    'status' => $p['status'],
                    'proof_url' => $p['proof_url'] ?? '',
                    'paid_nominal' => (int) ($p['paid_nominal'] ?? 0),
                    'admin_note' => $p['admin_note'] ?? '',
                    'cash_received_by' => $p['cash_received_by'] ?? '',
                    'cash_received_at' => $p['cash_received_at'] ?? '',
                    'verified_by' => $p['verified_by'] ?? '',
                    'verified_at' => $p['verified_at'] ?? '',
                    'created_at' => $this->ts($p['created_at'] ?? null),
                    'updated_at' => $this->ts($p['updated_at'] ?? null),
                ]);
            }
            $counts['payments'] = [count($sqlitePay), Payment::count()];

            // 8. PPOB & Custom Requests
            $sqlitePpob = $pdo->query('SELECT * FROM ppob_transactions ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqlitePpob as $t) {
                PpobTransaction::create([
                    'tx_code' => $t['tx_code'],
                    'category' => $t['category'],
                    'operator' => $t['operator'],
                    'target_number' => $t['target_number'],
                    'product_id' => $t['product_id'],
                    'product_name' => $t['product_name'],
                    'base_cost' => (int) $t['base_cost'],
                    'sell_price' => (int) $t['sell_price'],
                    'margin' => (int) $t['margin'],
                    'payment_method' => $t['payment_method'],
                    'status' => $t['status'],
                    'customer_name' => $t['customer_name'] ?? '',
                    'customer_wa' => $t['customer_wa'] ?? '',
                    'admin_note' => $t['admin_note'] ?? '',
                    'created_at' => $this->ts($t['created_at'] ?? null),
                    'updated_at' => $this->ts($t['updated_at'] ?? null),
                ]);
            }
            $counts['ppob_transactions'] = [count($sqlitePpob), PpobTransaction::count()];

            $sqliteFav = $pdo->query('SELECT * FROM ppob_favorites ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteFav as $f) {
                PpobFavorite::create([
                    'label' => $f['label'],
                    'target_number' => $f['target_number'],
                    'operator' => $f['operator'] ?? '',
                    'created_at' => $this->ts($f['created_at'] ?? null),
                    'updated_at' => $this->ts($f['created_at'] ?? null),
                ]);
            }
            $counts['ppob_favorites'] = [count($sqliteFav), PpobFavorite::count()];

            $sqliteCr = $pdo->query('SELECT * FROM custom_requests ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteCr as $cr) {
                CustomRequest::create([
                    'request_code' => $cr['request_code'],
                    'customer_name' => $cr['customer_name'],
                    'customer_wa' => $cr['customer_wa'],
                    'service_type' => $cr['service_type'],
                    'description' => $cr['description'],
                    'address' => $cr['address'],
                    'schedule_date' => $cr['schedule_date'],
                    'schedule_time' => $cr['schedule_time'],
                    'budget_estimate' => $cr['budget_estimate'] ?? '',
                    'photo_url' => $cr['photo_url'] ?? '',
                    'status' => $cr['status'],
                    'quoted_price' => (int) ($cr['quoted_price'] ?? 0),
                    'extra_fee' => (int) ($cr['extra_fee'] ?? 0),
                    'customer_approved' => (bool) ($cr['customer_approved'] ?? 0),
                    'assigned_member_id' => $cr['assigned_member_id'] ?? '',
                    'assigned_member_name' => $cr['assigned_member_name'] ?? '',
                    'assigned_member_phone' => $cr['assigned_member_phone'] ?? '',
                    'admin_note' => $cr['admin_note'] ?? '',
                    'history_json' => json_decode($cr['history_json'] ?? '[]', true) ?: [],
                    'created_at' => $this->ts($cr['created_at'] ?? null),
                    'updated_at' => $this->ts($cr['updated_at'] ?? null),
                ]);
            }
            $counts['custom_requests'] = [count($sqliteCr), CustomRequest::count()];

            // 9. Notifications, Chat, Settings, Activity Logs
            $sqliteNotif = $pdo->query('SELECT * FROM notifications ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteNotif as $n) {
                Notification::create([
                    'title' => $n['title'],
                    'body' => $n['body'],
                    'target_tab' => $n['target_tab'] ?? 'pesanan',
                    'ticket_code' => $n['ticket_code'] ?? '',
                    'is_read' => (bool) ($n['is_read'] ?? 0),
                    'created_at' => $this->ts($n['created_at'] ?? null),
                    'updated_at' => $this->ts($n['created_at'] ?? null),
                ]);
            }
            $counts['notifications'] = [count($sqliteNotif), Notification::count()];

            $sqliteThreads = $pdo->query('SELECT * FROM chat_threads')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteThreads as $t) {
                ChatThread::create([
                    'id' => $t['id'],
                    'sender' => $t['sender'],
                    'role' => $t['role'],
                    'unread' => (bool) ($t['unread'] ?? 0),
                    'created_at' => $this->ts($t['updated_at'] ?? null),
                    'updated_at' => $this->ts($t['updated_at'] ?? null),
                ]);
            }
            $counts['chat_threads'] = [count($sqliteThreads), ChatThread::count()];

            $sqliteMsgs = $pdo->query('SELECT * FROM chat_messages ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteMsgs as $m) {
                ChatMessage::create([
                    'thread_id' => $m['thread_id'],
                    'sender_type' => $m['sender_type'],
                    'text' => $m['text'],
                    'time_label' => $m['time_label'],
                    'created_at' => $this->ts($m['created_at'] ?? null),
                    'updated_at' => $this->ts($m['created_at'] ?? null),
                ]);
            }
            $counts['chat_messages'] = [count($sqliteMsgs), ChatMessage::count()];

            $sqliteCfg = $pdo->query('SELECT * FROM bot_config')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteCfg as $c) {
                $group = str_starts_with($c['key'], 'payment_') ? 'payment' : 'bot';
                ApplicationSetting::create([
                    'key' => $c['key'],
                    'value' => $c['value'],
                    'group' => $group,
                    'created_at' => $this->ts($c['updated_at'] ?? null),
                    'updated_at' => $this->ts($c['updated_at'] ?? null),
                ]);
            }
            $counts['application_settings'] = [count($sqliteCfg), ApplicationSetting::count()];

            $sqliteLogs = $pdo->query('SELECT * FROM admin_activity_logs ORDER BY id ASC')->fetchAll(PDO::FETCH_ASSOC);
            foreach ($sqliteLogs as $l) {
                ActivityLog::create([
                    'actor_id' => $l['actor_id'],
                    'actor_name' => $l['actor_name'],
                    'action' => $l['action'],
                    'target_ticket' => $l['target_ticket'] ?? '',
                    'detail' => $l['detail'] ?? '',
                    'created_at' => $this->ts($l['created_at'] ?? null),
                ]);
            }
            $counts['activity_logs'] = [count($sqliteLogs), ActivityLog::count()];

            DB::commit();

            $this->table(['Table', 'SQLite Rows', 'MySQL Rows', 'Match'], collect($counts)->map(function ($v, $k) {
                return [$k, $v[0], $v[1], $v[0] === $v[1] ? 'OK' : 'MISMATCH'];
            })->toArray());

            return self::SUCCESS;
        } catch (\Throwable $e) {
            DB::rollBack();
            $this->error("Migration failed: " . $e->getMessage());
            $this->error($e->getTraceAsString());
            return self::FAILURE;
        }
    }

    private function ts(?string $iso): string
    {
        if (!$iso) return now()->format('Y-m-d H:i:s');
        try {
            return Carbon::parse($iso)->format('Y-m-d H:i:s');
        } catch (\Throwable) {
            return now()->format('Y-m-d H:i:s');
        }
    }
}
