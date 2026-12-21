<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChatMessage;
use App\Models\ChatThread;
use App\Models\Notification;
use App\Support\JaskarHelper;
use Illuminate\Http\Request;

class InboxController extends Controller
{
    public function notifications()
    {
        $rows = Notification::orderByDesc('id')->limit(40)->get()->map(fn ($n) => [
            'id' => $n->id,
            'title' => $n->title,
            'body' => $n->body,
            'targetTab' => $n->target_tab,
            'ticketCode' => $n->ticket_code,
            'unread' => !$n->is_read,
            'time' => $n->created_at ? $n->created_at->format('H:i') : '',
        ]);
        return response()->json($rows);
    }

    public function readAllNotifications()
    {
        Notification::query()->update(['is_read' => true]);
        return response()->json(['ok' => true]);
    }

    public function readNotification(int $id)
    {
        Notification::where('id', $id)->update(['is_read' => true]);
        return response()->json(['ok' => true]);
    }

    public function threads()
    {
        $threads = ChatThread::with('messages')->get()->map(function ($t) {
            $msgs = $t->messages->map(fn ($m) => [
                'id' => $m->id,
                'from' => $m->sender_type,
                'text' => $m->text,
                'time' => $m->time_label,
            ])->values();

            return [
                'id' => $t->id,
                'sender' => $t->sender,
                'role' => $t->role,
                'unread' => (bool) $t->unread,
                'time' => $msgs->last()['time'] ?? 'Posko',
                'messages' => $msgs,
            ];
        });
        return response()->json($threads);
    }

    public function readAllThreads()
    {
        ChatThread::query()->update(['unread' => false]);
        return response()->json(['ok' => true]);
    }

    public function readThread(string $id)
    {
        ChatThread::where('id', $id)->update(['unread' => false]);
        return response()->json(['ok' => true]);
    }

    public function sendMessage(Request $request, string $id)
    {
        $text = trim((string) $request->input('text', ''));
        if ($text === '') {
            return response()->json(['error' => 'Pesan tidak boleh kosong.'], 400);
        }
        $thread = ChatThread::find($id);
        if (!$thread) {
            return response()->json(['error' => 'Thread tidak ditemukan.'], 404);
        }

        $timeLabel = now()->format('H:i');
        ChatMessage::create([
            'thread_id' => $thread->id,
            'sender_type' => 'me',
            'text' => $text,
            'time_label' => $timeLabel,
        ]);

        $botCfg = JaskarHelper::getBotConfig();
        $replyText = ($thread->id === 'thr-admin' && $botCfg['autoReplyEnabled'])
            ? JaskarHelper::generateCustomerBotReply($text)['reply']
            : ($thread->id === 'thr-admin'
                ? 'Terima kasih pesannya! Admin Posko JASA KARTA telah menerima pesan Anda.'
                : 'Info layanan resmi JASA KARTA dapat dilihat langsung di halaman Beranda.');

        ChatMessage::create([
            'thread_id' => $thread->id,
            'sender_type' => 'them',
            'text' => $replyText,
            'time_label' => $timeLabel,
        ]);

        $thread->update(['unread' => false, 'updated_at' => now()]);

        $msgs = ChatMessage::where('thread_id', $thread->id)->orderBy('id')->get()->map(fn ($m) => [
            'id' => $m->id,
            'from' => $m->sender_type,
            'text' => $m->text,
            'time' => $m->time_label,
        ])->values();

        return response()->json(['id' => $thread->id, 'messages' => $msgs], 201);
    }
}

