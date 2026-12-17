<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Storage\JsonStore;
use CometCMS\Workspaces\WorkspaceContext;

final class FormToken
{
    private string $key;

    public function __construct(private readonly WorkspaceContext $workspace)
    {
        $store = new JsonStore($workspace->root());
        $this->key = $store->read('form-secret')['key'] ?? $store->synchronized(function () use ($store): string {
            $key = $store->read('form-secret')['key'] ?? bin2hex(random_bytes(32));
            $store->write(['key' => $key], 'form-secret');
            chmod($store->path('form-secret') . '.json', 0600);
            return $key;
        }, 'form-secret');
    }

    public function hash(string $value): string
    {
        return hash_hmac('sha256', $value, $this->key);
    }

    public function issue(string $id): string
    {
        $body = time() . '.' . bin2hex(random_bytes(12));
        return $body . '.' . $this->hash("token:$id:$body");
    }

    public function age(string $id, mixed $token): ?int
    {
        if (!is_string($token) || !preg_match('/^(\d{10})\.([a-f0-9]{24})\.([a-f0-9]{64})$/D', $token, $m)) return null;
        $age = time() - (int) $m[1];
        if ($age < 0 || $age > 7200 || !hash_equals($this->hash("token:$id:$m[1].$m[2]"), $m[3])) return null;
        return is_file($this->marker($token)) ? null : $age;
    }

    private function marker(string $token): string
    {
        return $this->workspace->path('cache') . '/form-used/' . hash('sha256', $token);
    }

    public function consume(string $token): bool
    {
        $path = $this->marker($token);
        $directory = dirname($path);
        if (!is_dir($directory) && !@mkdir($directory, 0700, true) && !is_dir($directory)) return false;
        // Exclusive creation also closes the race between two simultaneous POSTs.
        $handle = @fopen($path, 'x');
        if (!$handle) return false;
        fclose($handle);
        if (random_int(1, 50) === 1) {
            $cutoff = time() - 7200;
            foreach (glob($directory . '/*') ?: [] as $file) {
                if (@filemtime($file) < $cutoff) @unlink($file);
            }
        }
        return true;
    }

    public static function trap(string $token): string
    {
        return 'website_' . substr($token, 11, 12);
    }

    /** Only the template is cached. Each delivered form gets its own signed timestamp and trap. */
    public function personalize(string $html): string
    {
        return preg_replace_callback('~<!--comet-form:(type-[a-f0-9]{24})-->(.*?)<!--comet-trap-->(<div class="c-form-hp".*?</div>)~s', function ($match) {
            $token = $this->issue($match[1]);
            $trap = str_replace('name="website_url"', 'name="' . self::trap($token) . '"', $match[3]);
            $hidden = '<input type="hidden" name="_form_token" value="' . $token . '">';
            return $hidden . (random_int(0, 1) ? $trap . $match[2] : $match[2] . $trap);
        }, $html) ?? $html;
    }
}
