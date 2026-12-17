<?php

declare(strict_types=1);

use CometCMS\Core\ConflictException;
use CometCMS\Core\Mailer;
use CometCMS\Core\MailSettings;
use CometCMS\Core\ValidationException;
use CometCMS\Workspaces\WorkspaceContext;

test('mail settings isolate workspaces, protect credentials and support explicit disablement', function (): void {
    $workspace = new WorkspaceContext('mail-test');
    $workspace->ensure();
    $settings = new MailSettings($workspace);
    $input = ['mode' => 'smtp', 'host' => 'smtp.example.org', 'port' => 587, 'username' => 'sender',
        'password' => 'secret-for-test', 'from' => 'sender@example.org'];
    $admin = $settings->save($input);
    assert_true($admin['password_saved']);
    assert_false(str_contains(json_encode($admin), 'secret-for-test'));
    assert_same('server', (new MailSettings(new WorkspaceContext('other')))->admin()['mode']);
    assert_throws(ConflictException::class, fn() => $settings->save($input));
    foreach (['host' => 'other.example.org', 'port' => 465, 'username' => 'other', 'name' => "Bad\r\nBcc: other@example.org"] as $field => $value) {
        assert_throws(ValidationException::class, fn() => $settings->save([...$admin, $field => $value]));
    }
    $admin = $settings->save([...$admin, 'name' => 'Example']);
    assert_same('secret-for-test', $settings->effective()['password']);
    $admin = $settings->save([...$admin, 'mode' => 'off']);
    assert_false($admin['password_saved']);
    assert_false((new Mailer(workspace: $workspace))->configured());
    assert_false(str_contains(file_get_contents($workspace->root() . '/mail.json'), 'secret-for-test'));
    assert_throws(ValidationException::class, fn() => $settings->save([...$admin, 'mode' => 'php', 'from' => "x@example.org\nBcc: y@example.org"]));
    $settings->save([...$admin, 'mode' => 'php', 'from' => 'site@example.org']);
    assert_same('site@example.org', $settings->effective()['from']);
});
