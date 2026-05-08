<?php

namespace App\Exceptions;

use Throwable;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Foundation\Exceptions\Handler as ExceptionHandler;
use Illuminate\Validation\ValidationException;

class Handler extends ExceptionHandler
{
    protected $dontFlash = [
        'current_password',
        'password',
        'password_confirmation',
    ];

    public function register(): void
    {
        //
    }

    protected function unauthenticated($request, AuthenticationException $exception)
    {
        return response()->json([
            'message' => 'Unauthenticated.'
        ], 401);
    }

    public function render($request, Throwable $exception)
    {
        if ($request->is('api/*') || $request->expectsJson()) {
            if ($exception instanceof ValidationException) {
                return response()->json([
                    'message' => $exception->getMessage() ?: 'The given data was invalid.',
                    'errors' => $exception->errors(),
                ], 422);
            }

            $status = method_exists($exception, 'getStatusCode')
                ? $exception->getStatusCode()
                : 500;
            $isDebug = (bool) config('app.debug');
            $isServerError = $status >= 500;

            return response()->json([
                'message' => $isServerError
                    ? ($isDebug ? $exception->getMessage() : 'An error occurred.')
                    : (trim((string) $exception->getMessage()) ?: 'Request failed.'),
                'error_code' => $status,
            ], $status);
        }

        return parent::render($request, $exception);
    }
}
