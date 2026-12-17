<?php

declare(strict_types=1);

namespace CometCMS\Site;

use CometCMS\Auth\PermissionService;
use CometCMS\Auth\UserRepository;
use CometCMS\Core\Mailer;
use CometCMS\Logging\Logger;

final class FormNotification
{
    public function __construct(private readonly Mailer $mailer) {}

    public function send(array $form, array $entry, string $workspace): void
    {
        if (empty($form['notify_roles']) || !$this->mailer->configured()) {
            return;
        }

        $permissions = new PermissionService();
        $context = ['type' => 'content', 'collection' => $form['type'], 'workspace' => $workspace, 'entry' => $entry];
        // Keep visitor-provided fields and uploads inside the authenticated CMS.
        $body = "A new submission was saved in CometCMS.\r\n\r\n"
            . "Workspace: {$workspace}\r\nForm: {$form['name']}\r\nEntry: {$entry['uid']}\r\n"
            . "Saved: {$entry['created_at']}\r\nStatus: {$entry['status']}\r\n";
        $seen = [];
        foreach ((new UserRepository())->all() as $user) {
            $email = trim((string) ($user['email'] ?? ''));
            $key = strtolower($email);
            if (!in_array($user['role'] ?? '', $form['notify_roles'], true)
                || !filter_var($email, FILTER_VALIDATE_EMAIL) || isset($seen[$key])
                || !$permissions->allows($user, 'content.read', $context + ['principal' => $user])) {
                continue;
            }

            $seen[$key] = true;
            try {
                if ($this->mailer->send($email, 'CometCMS: New form submission', $body)) {
                    continue;
                }
            } catch (\Throwable) {
                // Transport errors must not prevent delivery to other recipients.
            }
            (new Logger())->warning('site.form_notification_failed', ['form' => $form['id'], 'user' => $user['id']]);
        }
    }
}
