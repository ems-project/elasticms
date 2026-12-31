<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Tests\Unit\Common;

use EMS\CommonBundle\Common\EMSLink;
use EMS\CommonBundle\Common\ImageEditorSettings;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ImageEditorSettingsTest extends TestCase
{
    private const array SETTINGS = [
        'crop' => ['x' => 10, 'y' => 20, 'width' => 300, 'height' => 200],
        'rotate' => 90,
        'flip_horizontal' => true,
        'flip_vertical' => false,
    ];

    public function testRoundTrip(): void
    {
        self::assertSame(self::SETTINGS, ImageEditorSettings::tryFrom(self::SETTINGS)?->toArray());
        self::assertSame(self::SETTINGS, ImageEditorSettings::tryFrom([...self::SETTINGS, 'unknown' => 1])?->toArray());
    }

    public function testDefaults(): void
    {
        self::assertSame(
            ['crop' => self::SETTINGS['crop'], 'rotate' => 0, 'flip_horizontal' => false, 'flip_vertical' => false],
            ImageEditorSettings::tryFrom(['crop' => self::SETTINGS['crop']])?->toArray()
        );
    }

    #[DataProvider('invalidSettings')]
    public function testInvalid(mixed $settings): void
    {
        self::assertNull(ImageEditorSettings::tryFrom($settings));
    }

    /**
     * @return iterable<string, array{mixed}>
     */
    public static function invalidSettings(): iterable
    {
        $crop = self::SETTINGS['crop'];

        yield 'null' => [null];
        yield 'string' => ['10,20,300,200'];
        yield 'no crop' => [['rotate' => 90]];
        yield 'missing value' => [['crop' => ['x' => 0, 'y' => 0, 'width' => 1]]];
        yield 'negative' => [['crop' => [...$crop, 'x' => -1]]];
        yield 'decimal' => [['crop' => [...$crop, 'y' => 1.5]]];
        yield 'no width' => [['crop' => [...$crop, 'width' => 0]]];
        yield 'free rotation' => [[...self::SETTINGS, 'rotate' => 45]];
        yield 'flip' => [[...self::SETTINGS, 'flip_vertical' => 1]];
    }

    #[DataProvider('links')]
    public function testFromLink(string $link, ?string $expected): void
    {
        \preg_match(EMSLink::PATTERN, $link, $match);
        self::assertSame($expected, ImageEditorSettings::getLinkConfigHash(EMSLink::fromMatch($match)->getQuery()));
    }

    /**
     * @return iterable<string, array{string, ?string}>
     */
    public static function links(): iterable
    {
        $config = 'c0f1';

        yield 'config' => ['src="ems://asset:abc?type=image%2Fpng&name=a.png&config='.$config.'"', $config];
        yield 'encoded ampersand' => ['src="ems://asset:abc?type=image/png&amp;name=a.png&amp;config='.$config.'"', $config];
        yield 'invalid config' => ['src="ems://asset:abc?type=image/png&name=a.png&config=../a"', null];
        yield 'no config' => ['src="ems://asset:abc?type=image/png&name=a.png"', null];
        yield 'no query' => ['src="ems://asset:abc"', null];
        yield 'svg' => ['src="ems://asset:abc?type=image/svg%2Bxml&name=a.svg&config='.$config.'"', null];
    }

    public function testRouteParameters(): void
    {
        self::assertSame(
            ['hash_config' => 'c0f1', 'hash' => 'abc', 'filename' => 'mijn-foto.jpg'],
            ImageEditorSettings::getLinkRouteParameters('abc', ['type' => 'image/jpeg', 'name' => 'Mijn foto.jpg', 'config' => 'c0f1'])
        );
        self::assertNull(ImageEditorSettings::getLinkRouteParameters('abc', ['type' => 'image/jpeg', 'name' => 'a.jpg']));
    }

    public function testAssetConfig(): void
    {
        $settings = ImageEditorSettings::tryFrom(self::SETTINGS);
        self::assertNotNull($settings);
        $config = $settings->toAssetConfig('abc', 'image/png');

        self::assertEquals($settings, ImageEditorSettings::fromAssetConfig($config));
        self::assertSame('abc', ImageEditorSettings::getResizedHash($config));
        self::assertNull(ImageEditorSettings::fromAssetConfig(['_mime_type' => 'image/png']));
        self::assertNull(ImageEditorSettings::getResizedHash(['_image_resized_hash' => '../abc']));
    }

    public function testSupports(): void
    {
        self::assertTrue(ImageEditorSettings::supports('image/webp'));
        self::assertFalse(ImageEditorSettings::supports('image/gif'));
    }
}
