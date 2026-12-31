<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Tests\Unit\Common;

use EMS\CommonBundle\Common\EMSLink;
use EMS\CommonBundle\Common\ImageCrop;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ImageCropTest extends TestCase
{
    public function testRoundTrip(): void
    {
        $crop = ImageCrop::fromString('10,20,300,200,90,1,0');

        self::assertSame(10, $crop->x);
        self::assertSame(20, $crop->y);
        self::assertSame(300, $crop->width);
        self::assertSame(200, $crop->height);
        self::assertSame(90, $crop->rotate);
        self::assertTrue($crop->flipHorizontal);
        self::assertFalse($crop->flipVertical);
        self::assertSame('10,20,300,200,90,1,0', (string) $crop);
    }

    #[DataProvider('invalidCrops')]
    public function testInvalid(mixed $crop): void
    {
        self::assertNull(ImageCrop::tryFrom($crop));
    }

    /**
     * @return iterable<string, array{mixed}>
     */
    public static function invalidCrops(): iterable
    {
        yield 'null' => [null];
        yield 'array' => [['1']];
        yield 'empty' => [''];
        yield 'missing value' => ['0,0,10,10,0,0'];
        yield 'negative' => ['-1,0,10,10,0,0,0'];
        yield 'decimal' => ['1.5,0,10,10,0,0,0'];
        yield 'no width' => ['0,0,0,10,0,0,0'];
        yield 'too large' => ['0,0,1000000,10,0,0,0'];
        yield 'free rotation' => ['0,0,10,10,45,0,0'];
        yield 'flip' => ['0,0,10,10,0,2,0'];
        yield 'new line' => ["0,0,10,10,0,0,0\n"];
    }

    #[DataProvider('links')]
    public function testFromLink(string $link, ?string $expected): void
    {
        \preg_match(EMSLink::PATTERN, $link, $match);
        self::assertSame($expected, ImageCrop::getLinkConfigHash(EMSLink::fromMatch($match)->getQuery()));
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
            ImageCrop::getLinkRouteParameters('abc', ['type' => 'image/jpeg', 'name' => 'Mijn foto.jpg', 'config' => 'c0f1'])
        );
        self::assertNull(ImageCrop::getLinkRouteParameters('abc', ['type' => 'image/jpeg', 'name' => 'a.jpg']));
    }

    public function testAssetConfig(): void
    {
        $crop = ImageCrop::fromString('0,0,1,1,0,0,0');

        self::assertEquals($crop, ImageCrop::fromAssetConfig($crop->toAssetConfig('image/png')));
        self::assertNull(ImageCrop::fromAssetConfig(['_mime_type' => 'image/png']));
    }

    public function testUnsupportedType(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        ImageCrop::fromString('0,0,1,1,0,0,0')->toAssetConfig('image/gif');
    }
}
