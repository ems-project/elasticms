<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Tests\Unit\Storage\Processor;

use EMS\CommonBundle\Common\ImageEditorSettings;
use EMS\CommonBundle\Helper\Cache;
use EMS\CommonBundle\Storage\Processor\Config;
use EMS\CommonBundle\Storage\Processor\Processor;
use EMS\CommonBundle\Storage\StorageManager;
use GuzzleHttp\Psr7\Utils;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\HttpKernel\Config\FileLocator;

final class ProcessorTest extends TestCase
{
    public function testEditedImageIsServedAsIs(): void
    {
        $settings = ImageEditorSettings::tryFrom(['crop' => ['x' => 0, 'y' => 0, 'width' => 10, 'height' => 10]]);
        self::assertNotNull($settings);

        $storageManager = $this->createMock(StorageManager::class);
        $storageManager->expects($this->once())->method('getStream')->with('def')->willReturn(Utils::streamFor('edited'));
        $storageManager->expects($this->never())->method('getFile');
        $storageManager->expects($this->never())->method('saveCache');

        $config = new Config($storageManager, 'abc', 'c0f1', $settings->toAssetConfig('def', 'image/jpeg'));
        $processor = new Processor($storageManager, new NullLogger(), new Cache('sha1'), $this->createStub(FileLocator::class));

        self::assertSame('edited', $processor->getStream($config, 'photo.jpg')->getContents());
        self::assertSame('image/jpeg', $config->getMimeType());
    }
}
