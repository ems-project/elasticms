<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Tests\Unit\Storage\Processor;

use EMS\CommonBundle\Common\ImageEditorSettings;
use EMS\CommonBundle\Helper\Cache;
use EMS\CommonBundle\Helper\EmsFields;
use EMS\CommonBundle\Storage\File\LocalFile;
use EMS\CommonBundle\Storage\Processor\Config;
use EMS\CommonBundle\Storage\Processor\Processor;
use EMS\CommonBundle\Storage\StorageManager;
use EMS\Helpers\File\TempFile;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\HttpKernel\Config\FileLocator;

final class ProcessorTest extends TestCase
{
    /**
     * @param array<string, int|string> $options
     */
    #[DataProvider('configs')]
    public function testEditedImageIsTheSource(array $options, int $width, int $height): void
    {
        $settings = ImageEditorSettings::tryFrom(['crop' => ['x' => 0, 'y' => 0, 'width' => 60, 'height' => 40]]);
        self::assertNotNull($settings);
        $edited = TempFile::create();
        \imagepng(\imagecreatetruecolor(60, 40), $edited->path);

        $storageManager = $this->createMock(StorageManager::class);
        $storageManager->expects($this->once())->method('getFile')->with('def')->willReturn(new LocalFile($edited->path));
        $storageManager->expects($this->once())->method('saveCache');

        $config = new Config($storageManager, 'abc', 'c0f1', [
            ...$settings->toAssetConfig('def', 'image/png'),
            EmsFields::ASSET_CONFIG_AUTO_ROTATE => false,
            ...$options,
        ]);
        $processor = new Processor($storageManager, new NullLogger(), new Cache('sha1'), $this->createStub(FileLocator::class));
        $size = \getimagesizefromstring($processor->getStream($config, 'photo.png')->getContents());

        self::assertIsArray($size);
        self::assertSame([$width, $height, 'image/png'], [$size[0], $size[1], $size['mime']]);
    }

    /**
     * @return iterable<string, array{array<string, int|string>, int, int}>
     */
    public static function configs(): iterable
    {
        yield 'own size' => [[], 60, 40];
        yield 'resized' => [['_resize' => 'ratio', '_width' => 30], 30, 20];
    }

    public function testEditedImageIsIgnoredByOtherProcessors(): void
    {
        $config = new Config($this->createStub(StorageManager::class), 'abc', 'c0f1', ['_image_resized_hash' => 'def']);

        self::assertSame('abc', $config->getAssetHash());
    }
}
