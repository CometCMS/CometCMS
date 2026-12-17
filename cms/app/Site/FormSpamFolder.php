<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Content\ContentRepository;
use CometCMS\Core\ValidationException;
use CometCMS\Media\MediaRepository;
use CometCMS\Storage\JsonStore;

/** Kept outside content, media, page cache and site exports. */
final class FormSpamFolder
{
    private JsonStore $store;

    public function __construct(private readonly SiteRepository $site)
    {
        $this->store = new JsonStore($site->workspace()->path('form-spam'));
    }

    public function count(string $outcome): void
    {
        $this->store->synchronized(function () use ($outcome) {
            $stats = $this->store->read('stats') ?? [];
            $stats[$outcome] = ($stats[$outcome] ?? 0) + 1;
            $this->store->write($stats, 'stats');
            if (random_int(1, 50) === 1) $this->prune();
        }, 'folder');
    }

    public function hold(array $form, array $payload, array $assessment, array $files = []): void
    {
        $this->store->synchronized(fn() => $this->storeItem($form, $payload, $assessment, $files), 'folder');
    }

    private function storeItem(array $form, array $payload, array $assessment, array $files, ?array $original = null): void
    {
        $expires = time() + $form['spam']['days'] * 86400;
        // The expiry prefix lets cleanup skip live records without reading message bodies.
        $id = sprintf('%08x', $expires) . bin2hex(random_bytes(12));
        $limit = max(1, (int) comet_config('site.forms.quarantine_limit', 1000));
        if (count(glob($this->store->path('items') . '/*.json') ?: []) >= $limit) {
            $this->prune();
            if (count(glob($this->store->path('items') . '/*.json') ?: []) >= $limit) {
                throw new ValidationException(['form' => 'The spam folder is full.']);
            }
        }
        $directory = $this->store->path('files');
        if ($files && !is_dir($directory) && !mkdir($directory, 0700, true) && !is_dir($directory)) throw new \RuntimeException('Cannot create quarantine.');
        try {
            foreach ($files as $file) {
                if (!copy($this->site->workspace()->path('media') . '/' . $file, $directory . '/' . $file)) throw new \RuntimeException('Cannot quarantine upload.');
            }
            $this->store->write([
                'id' => $id, 'type' => $form['type'], 'created_at' => gmdate('c'), 'expires' => $expires,
                'payload' => $payload, 'files' => $files, 'original' => $original, ...$assessment,
            ], 'items', $id);
        } catch (\Throwable $error) {
            foreach ($files as $file) @unlink($directory . '/' . $file);
            throw $error;
        }
    }

    private function remove(array $item): void
    {
        foreach ($item['files'] as $file) @unlink($this->store->path('files') . '/' . $file);
        $this->store->delete('items', $item['id']);
    }

    private function prune(): void
    {
        foreach (glob($this->store->path('items') . '/*.json') ?: [] as $path) {
            $id = basename($path, '.json');
            if (hexdec(substr($id, 0, 8)) > time()) continue;
            $item = $this->store->read('items', $id);
            if ($item && $item['expires'] <= time()) $this->remove($item);
        }
    }

    public function review(int $page = 1, ?string $type = null, ?callable $visible = null): array
    {
        return $this->store->synchronized(function () use ($page, $type, $visible) {
            $this->prune();
            $paths = glob($this->store->path('items') . '/*.json') ?: [];
            $dates = array_map('filemtime', $paths);
            array_multisort($dates, SORT_DESC, $paths);
            $items = [];
            $offset = (max(1, $page) - 1) * 20;
            $total = 0;
            // Only scoped reviews need to inspect records outside the requested page.
            if ($type === null) {
                $total = count($paths);
                $paths = array_slice($paths, $offset, 20);
            }
            foreach ($paths as $path) {
                $row = $this->store->read('items', basename($path, '.json'));
                if ($type !== null) {
                    if (($row['type'] ?? null) !== $type) continue;
                    // Manually flagged entries retain their original author and publication state.
                    $entry = $row['original'] ?? ['id' => $row['id'], 'status' => 'draft', 'author_id' => null];
                    if ($visible && !$visible(['entry' => $entry])) continue;
                    $total++;
                    if ($total <= $offset || count($items) >= 20) continue;
                }
                unset($row['original'], $row['files']);
                $items[] = $row;
            }
            return ['items' => $items, 'total' => $total, 'stats' => $type === null ? ($this->store->read('stats') ?? []) : []];
        }, 'folder');
    }

    public function moderate(string $action, string $id, array $user, string $type = ''): void
    {
        $content = ContentRepository::make($this->site->workspace());
        $this->store->synchronized(function () use ($action, $id, $user, $type, $content) {
            $this->prune();
            if ($action === 'mark' && !empty($this->site->types()[$type]['allow_submissions'])) {
                $form = ['type' => $type] + FormRepository::settings($this->site->types()[$type]['submission_settings'] ?? []);
                $content->quarantineEntry($type, $id, function ($entry) use ($form) {
                    $this->storeItem($form, $entry['values'], ['score' => 0, 'signals' => ['manual' => 0]], [], $entry);
                });
                return;
            }
            $item = preg_match('/^[a-f0-9]{32}$/D', $id) ? $this->store->read('items', $id) : null;
            if (!$item || ($type !== '' && $item['type'] !== $type) || !in_array($action, ['restore', 'delete'], true)) throw new ValidationException(['item' => 'Invalid spam item or action.']);
            if ($action === 'restore') {
                if (empty($this->site->types()[$item['type']]['allow_submissions'])) throw new ValidationException(['type' => 'Form no longer available.']);
                if ($item['original']) $content->recoverSubmission($item['original']);
                else $this->restore($item, $content, $user);
            }
            $this->remove($item);
        }, 'folder');
        $this->count($action);
    }

    private function restore(array $item, ContentRepository $content, array $user): void
    {
        $media = new MediaRepository($this->site->workspace());
        $copied = [];
        try {
            foreach ($item['files'] as $file) {
                $target = $media->directory() . '/' . $file;
                if (file_exists($target) || !copy($this->store->path('files') . '/' . $file, $target)) throw new \RuntimeException('Cannot restore upload.');
                $copied[] = $file;
                $media->updateVisibility($file, 'private');
            }
            $content->save($item['type'], ['status' => 'draft'] + $item['payload'], $user);
        } catch (\Throwable $error) {
            foreach ($copied as $file) $media->delete($file);
            throw $error;
        }
    }
}
