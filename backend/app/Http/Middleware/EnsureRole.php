<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();
        if (!$user) {
            return response()->json(['error' => 'Silakan login terlebih dahulu.'], 401);
        }

        // super_admin has full access; operator can access admin endpoints except restricted ones if needed
        $userRole = $user->role;
        $allowed = $roles;
        if (in_array('admin', $roles, true)) {
            $allowed = array_unique(array_merge($allowed, ['super_admin', 'operator']));
        }

        if (!in_array($userRole, $allowed, true)) {
            return response()->json([
                'error' => 'Akses ditolak. Memerlukan peran ' . implode('/', $roles) . '.',
            ], 403);
        }

        return $next($request);
    }
}

