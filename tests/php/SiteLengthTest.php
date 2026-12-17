<?php

declare(strict_types=1);

use CometCMS\Site\LayoutSchema;
use CometCMS\Site\Length;
use CometCMS\Site\NodeRenderer;

/** The normalized element of $kind with $props. */
function comet_length_element(string $kind, array $props): array
{
    return LayoutSchema::normalizeComponent([LayoutSchema::node('column', [], [], [['id' => 'el', 'kind' => $kind, 'props' => $props]])], 'column')[0]['children'][0];
}

test('element sizes keep known units within their bounds', function (): void {
    $width = static fn(mixed $value): int|string => comet_length_element('image', ['max_width' => $value])['props']['max_width'];
    foreach ([
        [390, 390], ['390', 390], ['390px', 390], [390.7, 390], [99999, LayoutSchema::MAX_IMAGE_WIDTH], [-5, 0],
        ['50%', '50%'], ['12.50rem', '12.5rem'], ['33.333vw', '33.33vw'], ['60svh', '60svh'], ['70dvh', '70dvh'], ['250%', '100%'], ['9999rem', '150rem'], ['0%', 0],
    ] as [$input, $expected]) {
        assert_same($expected, $width($input), var_export($input, true));
    }
    foreach (['50', 'red', '10em', '10pt', '-5%', '1e3vw', "5%\n", '5%;color:red', 'calc(1px)', ['5%'], null, true] as $input) {
        assert_same($input === '50' ? 50 : 0, $width($input), var_export($input, true));
    }

    $icon = comet_length_element('icon', ['size' => '0.1rem', 'shape_padding' => '50%'])['props'];
    assert_same('0.75rem', $icon['size'], 'Font units start where the pixels do.');
    assert_same(16, $icon['shape_padding'], 'Icons have no width to take a percentage of.');
    assert_same(['px', '%', 'rem', 'vw', 'vh', 'svh', 'dvh'], array_keys(LayoutSchema::spec()['kinds']['image']['props']['max_width']['units']));
    assert_same('', Length::css('5%;color:red'));
});

test('image widths in other units are rendered as bounds of the element', function (): void {
    comet_site_test_setup();
    file_put_contents(comet_test_workspace_path() . '/media/photo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="red"/></svg>');
    $render = static fn(array $props): string => (new NodeRenderer(comet_site_test_context()))->render([comet_length_element('image', ['media' => 'photo.svg', ...$props])]);

    $html = $render(['max_width' => '50%']);
    assert_true(str_contains($html, 'c-img-sized c-img-max-share'));
    assert_true(str_contains($html, 'style="--c-img-max:50%"'));
    $html = $render(['min_width' => 200, 'max_width' => '20rem']);
    assert_true(str_contains($html, 'style="--c-img-min:200px;--c-img-max:20rem"'));
    assert_false(str_contains($html, '-share'));
    assert_true(str_contains($render(['min_width' => '30%']), 'c-img-min-share'));
});

test('image sizes follow a maximum width in other units', function (): void {
    if (!function_exists('imagecreatetruecolor') || !function_exists('imagejpeg')) {
        return;
    }

    comet_site_test_setup();
    comet_image_sizes_jpeg('mid.jpg', 1500, 750);
    $sizes = static function (mixed $width): string {
        $span = ['mobile' => 12, 'tablet' => 0, 'desktop' => 6];
        $html = (new NodeRenderer(comet_site_test_context()))->render(comet_image_sizes_page(LayoutSchema::node('image', ['media' => 'mid.jpg', 'max_width' => $width]), $span));

        return preg_match('/ sizes="([^"]*)"/', $html, $match) === 1 ? $match[1] : '';
    };
    $column = '(min-width: 1024px) min(50vw, 600px), min(100vw, 1200px)';
    assert_same($column, $sizes(0));
    assert_same('(min-width: 1024px) min(25vw, 300px), min(50vw, 600px)', $sizes('50%'));
    assert_same('(min-width: 1024px) min(30vw, 600px), min(30vw, 1200px)', $sizes('30vw'));
    assert_same('(min-width: 1024px) min(50vw, 340px), min(100vw, 340px)', $sizes('20rem'), 'The default base font size is 17px.');
    assert_same($column, $sizes('50svh'), 'A share of the screen height says nothing about the width.');
});

test('icons and section dividers render sizes in other units', function (): void {
    comet_site_test_setup();
    $renderer = new NodeRenderer(comet_site_test_context());

    assert_true(str_contains($renderer->render([comet_length_element('icon', ['size' => 48])]), 'width="48" height="48"'));
    $html = $renderer->render([comet_length_element('icon', ['size' => '3rem', 'shape' => 'circle', 'shape_padding' => 8])]);
    assert_true(str_contains($html, '<svg class="c-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style="width:3rem;height:auto"'));
    assert_true(str_contains($html, 'style="width:calc(3rem + 2 * 8px);padding:8px;'));
    assert_true(str_contains($renderer->render([comet_length_element('icon', ['size' => '3rem', 'shape' => 'circle', 'shape_padding' => 0])]), 'width:calc(3rem + 2 * 0px);padding:0px;'));
    assert_same(2, substr_count($renderer->render([comet_length_element('theme_toggle', ['size' => '2em'])]), 'style="width:2em;height:auto"'));

    $section = LayoutSchema::node('section', ['divider_top' => 'wave', 'divider_top_height' => '12vh'], [], [LayoutSchema::node('row', [], [], [LayoutSchema::node('column', [], [], [LayoutSchema::node('heading')])])]);
    $section['responsive'] = ['mobile' => ['props' => ['divider_top_height' => '4rem']]];
    $nodes = LayoutSchema::normalize([$section]);
    assert_same('4rem', $nodes[0]['responsive']['mobile']['props']['divider_top_height']);
    assert_true(str_contains($renderer->render($nodes), 'style="--c-shape-h:12vh;--c-m-shape-h:4rem"'));
});

test('mcp builder accepts sizes in other units and explains the bounds', function (): void {
    [$token, $layout] = comet_test_builder_setup();
    $target = ['collection' => 'pages', 'variant' => 'detail'];
    [, $updated] = comet_test_mcp_tool($token, 'update_element', $target + ['revision' => $layout['revision'], 'element_id' => 'hero', 'props' => ['divider_top' => 'wave', 'divider_top_height' => '10svh']]);
    assert_same('10svh', $updated['data']['element']['props']['divider_top_height'] ?? null, json_encode($updated));
    [, $bad] = comet_test_mcp_tool($token, 'update_element', $target + ['revision' => $updated['data']['revision'], 'element_id' => 'hero', 'props' => ['divider_top_height' => '500svh']]);
    assert_true(str_contains(json_encode($bad, JSON_UNESCAPED_UNICODE), '1–100svh'), json_encode($bad));
});
