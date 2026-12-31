<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Tests\Unit\Storage\Processor;

use EMS\CommonBundle\Common\ImageCrop;
use EMS\CommonBundle\Helper\EmsFields;
use EMS\CommonBundle\Storage\Processor\Config;
use EMS\CommonBundle\Storage\Processor\Image;
use EMS\CommonBundle\Storage\StorageManager;
use EMS\Helpers\File\TempFile;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ImageCropProcessorTest extends TestCase
{
    private const int RED = 0xFF0000;
    private const int GREEN = 0x00FF00;
    private const int BLUE = 0x0000FF;
    private const int WHITE = 0xFFFFFF;

    /**
     * Source is 60x40: red (top left), green (top right), blue (bottom left) and white (bottom right).
     *
     * @param int[] $expected
     */
    #[DataProvider('crops')]
    public function testCrop(string $crop, int $width, int $height, array $expected): void
    {
        $this->assertImage($this->generate($this->createPng(), $crop, 'image/png'), $width, $height, $expected);
    }

    /**
     * @return iterable<string, array{string, int, int, int[]}>
     */
    public static function crops(): iterable
    {
        [$r, $g, $b, $w] = [self::RED, self::GREEN, self::BLUE, self::WHITE];

        yield 'full' => ['0,0,60,40,0,0,0', 60, 40, [$r, $g, $b, $w]];
        yield 'top left' => ['0,0,30,20,0,0,0', 30, 20, [$r, $r, $r, $r]];
        yield 'bottom right' => ['30,20,30,20,0,0,0', 30, 20, [$w, $w, $w, $w]];
        yield 'clockwise' => ['0,0,40,60,90,0,0', 40, 60, [$b, $r, $w, $g]];
        yield 'clockwise crop' => ['20,0,20,30,90,0,0', 20, 30, [$r, $r, $r, $r]];
        yield 'half turn' => ['0,0,60,40,180,0,0', 60, 40, [$w, $b, $g, $r]];
        yield 'counterclockwise' => ['0,0,40,60,270,0,0', 40, 60, [$g, $w, $r, $b]];
        yield 'flip horizontal' => ['0,0,60,40,0,1,0', 60, 40, [$g, $r, $w, $b]];
        yield 'flip vertical' => ['0,0,60,40,0,0,1', 60, 40, [$b, $w, $r, $g]];
        yield 'flip before rotate' => ['0,0,40,60,90,1,0', 40, 60, [$w, $g, $b, $r]];
        yield 'limited to the image' => ['30,20,500,500,0,0,0', 30, 20, [$w, $w, $w, $w]];
        yield 'outside the image' => ['500,500,10,10,0,0,0', 1, 1, [$w, $w, $w, $w]];
    }

    public function testCropBeforeResize(): void
    {
        $image = $this->generate($this->createPng(), '30,0,30,20,0,0,0', 'image/png', [
            EmsFields::ASSET_CONFIG_RESIZE => 'ratio',
            EmsFields::ASSET_CONFIG_WIDTH => 15,
        ]);

        $this->assertImage($image, 15, 10, [self::GREEN, self::GREEN, self::GREEN, self::GREEN]);
    }

    public function testKeepTransparency(): void
    {
        $source = $this->createSource();
        \imagealphablending($source, false);
        \imagesavealpha($source, true);
        \imagefilledrectangle($source, 0, 0, 29, 19, (int) \imagecolorallocatealpha($source, 0, 0, 0, 127));
        $file = TempFile::create();
        \imagepng($source, $file->path);

        $image = $this->generate($file, '20,0,20,30,90,0,0', 'image/png');

        self::assertSame(127, (int) \imagecolorat($image, 5, 5) >> 24);
    }

    #[DataProvider('orientations')]
    public function testExifOrientation(int $orientation): void
    {
        $image = $this->generate($this->createJpeg($orientation), '0,0,30,20,0,0,0', 'image/jpeg');

        $this->assertImage($image, 30, 20, [self::RED, self::RED, self::RED, self::RED]);
    }

    /**
     * @return iterable<string, array{int}>
     */
    public static function orientations(): iterable
    {
        foreach (\range(1, 8) as $orientation) {
            yield 'orientation '.$orientation => [$orientation];
        }
    }

    /**
     * @param int[] $expected
     */
    private function assertImage(\GdImage $image, int $width, int $height, array $expected): void
    {
        self::assertSame([$width, $height], [\imagesx($image), \imagesy($image)]);

        $right = $width - 1 - \intdiv($width, 5);
        $bottom = $height - 1 - \intdiv($height, 5);
        $left = \intdiv($width, 5);
        $top = \intdiv($height, 5);
        foreach ([[$left, $top], [$right, $top], [$left, $bottom], [$right, $bottom]] as $index => [$x, $y]) {
            $color = (int) \imagecolorat($image, $x, $y);
            foreach ([16, 8, 0] as $shift) {
                self::assertEqualsWithDelta(($expected[$index] >> $shift) & 0xFF, ($color >> $shift) & 0xFF, 30, \sprintf('corner %d', $index));
            }
        }
    }

    /**
     * @param array<string, bool|int|string> $options
     */
    private function generate(TempFile $file, string $crop, string $mimeType, array $options = []): \GdImage
    {
        $config = new Config($this->createStub(StorageManager::class), 'asset-hash', 'config-hash', [
            ...ImageCrop::fromString($crop)->toAssetConfig($mimeType),
            EmsFields::ASSET_CONFIG_AUTO_ROTATE => 'image/jpeg' === $mimeType,
            ...$options,
        ]);
        $image = \imagecreatefromstring((string) \file_get_contents(new Image($config)->generate($file->path)->getFilename()));
        self::assertInstanceOf(\GdImage::class, $image);

        return $image;
    }

    private function createSource(): \GdImage
    {
        $image = \imagecreatetruecolor(60, 40);
        \imagefilledrectangle($image, 0, 0, 29, 19, self::RED);
        \imagefilledrectangle($image, 30, 0, 59, 19, self::GREEN);
        \imagefilledrectangle($image, 0, 20, 29, 39, self::BLUE);
        \imagefilledrectangle($image, 30, 20, 59, 39, self::WHITE);

        return $image;
    }

    private function createPng(): TempFile
    {
        $file = TempFile::create();
        \imagepng($this->createSource(), $file->path);

        return $file;
    }

    /**
     * Store the pixels as a camera would do, the image is the source once the orientation is applied.
     */
    private function createJpeg(int $orientation): TempFile
    {
        $image = $this->createSource();
        if (\in_array($orientation, [2, 4, 5, 7], true)) {
            \imageflip($image, IMG_FLIP_HORIZONTAL);
        }
        $angle = match ($orientation) {
            3, 4 => 180,
            5, 6 => 90,
            7, 8 => 270,
            default => 0,
        };
        $image = \imagerotate($image, $angle, 0);
        self::assertInstanceOf(\GdImage::class, $image);

        $file = TempFile::create();
        \imagejpeg($image, $file->path, 100);
        $exif = "Exif\0\0MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01".\pack('n', $orientation)."\0\0\0\0\0\0";
        $jpeg = (string) \file_get_contents($file->path);
        \file_put_contents($file->path, \substr($jpeg, 0, 2)."\xFF\xE1".\pack('n', \strlen($exif) + 2).$exif.\substr($jpeg, 2));

        return $file;
    }
}
