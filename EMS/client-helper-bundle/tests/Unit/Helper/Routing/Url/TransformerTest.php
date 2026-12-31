<?php

declare(strict_types=1);

namespace EMS\ClientHelperBundle\Tests\Unit\Helper\Routing\Url;

use EMS\ClientHelperBundle\Helper\Cache\CacheHelper;
use EMS\ClientHelperBundle\Helper\ContentType\ContentTypeHelper;
use EMS\ClientHelperBundle\Helper\Elasticsearch\ClientRequest;
use EMS\ClientHelperBundle\Helper\Elasticsearch\ClientRequestManager;
use EMS\ClientHelperBundle\Helper\Environment\EnvironmentHelper;
use EMS\ClientHelperBundle\Helper\Routing\Url\Generator;
use EMS\ClientHelperBundle\Helper\Routing\Url\Transformer;
use EMS\CommonBundle\Common\ImageCrop;
use EMS\CommonBundle\Service\ElasticaService;
use EMS\CommonBundle\Twig\AssetExtension;
use PHPUnit\Framework\TestCase;
use Psr\Cache\CacheItemPoolInterface;
use Psr\Log\NullLogger;
use Symfony\Component\Routing\RequestContext;
use Symfony\Component\Routing\RouterInterface;
use Twig\Environment;

final class TransformerTest extends TestCase
{
    private const string LINK = 'ems://asset:abc?type=image%2Fjpeg&amp;name=photo.jpg';
    private const string CROP = '10,20,300,200,90,0,1';
    private const array SRC_CONFIG = [
        '_image_format' => 'webp',
        '_config_type' => 'image',
        '_resize' => 'ratio',
        '_width' => 800,
        '_height' => 0,
        '_quality' => 80,
    ];

    /** @var array<mixed> */
    private array $assetConfig = [];

    public function testWithoutCrop(): void
    {
        self::assertSame('<img src="/asset">', $this->transform('<img src="'.self::LINK.'">'));
        self::assertSame(self::SRC_CONFIG, $this->assetConfig);

        self::assertSame('<a href="/asset">', $this->transform('<a href="'.self::LINK.'">'));
        self::assertSame([], $this->assetConfig);
    }

    public function testCropIsCombinedWithTheSrcConfig(): void
    {
        self::assertSame('<img src="/asset">', $this->transform('<img src="'.self::LINK.'&amp;config=c0f1">'));
        self::assertSame([...self::SRC_CONFIG, '_crop' => self::CROP], $this->assetConfig);
    }

    public function testCropWithAssetFilePath(): void
    {
        $this->transform('<img src="'.self::LINK.'&config=c0f1">', ['asset_file_path' => true]);

        self::assertTrue($this->assetConfig['_get_file_path']);
        self::assertSame('image', $this->assetConfig['_config_type']);
        self::assertSame(self::CROP, $this->assetConfig['_crop']);
        self::assertSame(0, $this->assetConfig['_width']);
    }

    public function testCropWithoutSrc(): void
    {
        self::assertSame('<a href="/asset">', $this->transform('<a href="'.self::LINK.'&config=c0f1">'));
        self::assertSame(self::CROP, $this->assetConfig['_crop']);
    }

    public function testInvalidConfigIsIgnored(): void
    {
        self::assertSame('<img src="/asset?foo=bar">', $this->transform('<img src="'.self::LINK.'&config=nope&foo=bar">'));
        self::assertSame(self::SRC_CONFIG, $this->assetConfig);
    }

    /**
     * @param array<mixed> $config
     */
    private function transform(string $content, array $config = []): string
    {
        $assetExtension = $this->createStub(AssetExtension::class);
        $assetExtension->method('assetPath')->willReturnCallback(function (array $file, array $assetConfig): string {
            $this->assetConfig = $assetConfig;

            return '/asset';
        });
        $assetExtension->method('jsonFromFile')->willReturnMap([
            ['c0f1', ImageCrop::fromString(self::CROP)->toAssetConfig('image/jpeg')],
        ]);
        $router = $this->createStub(RouterInterface::class);
        $router->method('getContext')->willReturn(new RequestContext());
        $logger = new NullLogger();
        $clientRequest = new ClientRequest(
            $this->createStub(ElasticaService::class),
            new \ReflectionClass(EnvironmentHelper::class)->newInstanceWithoutConstructor(),
            new \ReflectionClass(CacheHelper::class)->newInstanceWithoutConstructor(),
            new \ReflectionClass(ContentTypeHelper::class)->newInstanceWithoutConstructor(),
            $logger,
            $this->createStub(CacheItemPoolInterface::class),
            'default',
            ['default' => true],
        );

        return new Transformer(
            $assetExtension,
            new ClientRequestManager([$clientRequest], $logger),
            new Generator($router),
            $this->createStub(Environment::class),
            $logger,
            null,
            self::SRC_CONFIG,
        )->transform($content, $config);
    }
}
