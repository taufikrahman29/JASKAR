#!/bin/sh
set -e

PORT_TO_USE="${PORT:-8000}"

# Configure Apache to listen on Railway's PORT
sed -i "s/Listen 80/Listen ${PORT_TO_USE}/" /etc/apache2/ports.conf
sed -i "s/:80/:${PORT_TO_USE}/" /etc/apache2/sites-available/000-default.conf

# Ensure APP_KEY exists
if [ -z "$APP_KEY" ]; then
  export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
  echo "[JASKAR] Generated runtime APP_KEY (set APP_KEY in Railway Variables for persistence)."
fi

# Configure database connection (MySQL if Railway MySQL env is present, otherwise SQLite fallback)
if [ -n "$MYSQLHOST" ] || [ -n "$MYSQL_URL" ] || [ -n "$DB_HOST" ] || [ -n "$DB_URL" ]; then
  export DB_CONNECTION="${DB_CONNECTION:-mysql}"
  echo "[JASKAR] Using database driver: ${DB_CONNECTION}"

  # Wait for MySQL readiness (up to 15 attempts x 2s = 30s)
  ATTEMPT=1
  MAX_ATTEMPTS=15
  until php -r '
    $url = getenv("DB_URL") ?: getenv("MYSQL_URL");
    if ($url) {
      $p = parse_url($url);
      $host = $p["host"] ?? "127.0.0.1";
      $port = $p["port"] ?? 3306;
      $db = ltrim($p["path"] ?? "", "/");
      $user = urldecode($p["user"] ?? "root");
      $pass = urldecode($p["pass"] ?? "");
    } else {
      $host = getenv("DB_HOST") ?: (getenv("MYSQLHOST") ?: "127.0.0.1");
      $port = getenv("DB_PORT") ?: (getenv("MYSQLPORT") ?: "3306");
      $db = getenv("DB_DATABASE") ?: (getenv("MYSQLDATABASE") ?: "laravel");
      $user = getenv("DB_USERNAME") ?: (getenv("MYSQLUSER") ?: "root");
      $pass = getenv("DB_PASSWORD") ?: (getenv("MYSQLPASSWORD") ?: "");
    }
    try {
      new PDO("mysql:host={$host};port={$port};dbname={$db}", $user, $pass, [PDO::ATTR_TIMEOUT => 3]);
      exit(0);
    } catch (Throwable $e) {
      fwrite(STDERR, "[JASKAR] Waiting for MySQL ({$host}:{$port}/{$db}): " . $e->getMessage() . "\n");
      exit(1);
    }
  '; do
    if [ "$ATTEMPT" -ge "$MAX_ATTEMPTS" ]; then
      echo "[JASKAR] ERROR: Could not connect to MySQL after ${MAX_ATTEMPTS} attempts." >&2
      exit 1
    fi
    ATTEMPT=$((ATTEMPT + 1))
    sleep 2
  done
else
  export DB_CONNECTION="sqlite"
  export DB_DATABASE="/app/storage/app/jaskar.sqlite"
  mkdir -p /app/storage/app
  touch /app/storage/app/jaskar.sqlite
  echo "[JASKAR] No MySQL env detected; using SQLite fallback at /app/storage/app/jaskar.sqlite"
fi

# Ensure writable storage & symlink
mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/app/public/uploads bootstrap/cache
chown -R www-data:www-data storage bootstrap/cache
chmod -R 775 storage bootstrap/cache

php artisan config:clear
php artisan migrate --force
php artisan db:seed --force
php artisan storage:link || true

# Re-apply www-data ownership after root-run artisan commands (e.g. sqlite / cache files)
chown -R www-data:www-data storage bootstrap/cache

# Production optimization caches
php artisan config:cache
php artisan route:cache
php artisan view:cache

echo "[JASKAR] Starting Apache on 0.0.0.0:${PORT_TO_USE}..."
exec apache2-foreground

