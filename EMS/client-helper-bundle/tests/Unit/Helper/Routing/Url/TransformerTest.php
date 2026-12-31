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
use EMS\CommonBundle\Common\ImageEditorSettings;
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
    private const array SETTINGS = ['crop' => ['x' => 10, 'y' => 20, 'width' => 300, 'height' => 200], 'rotate' => 90];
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

    public function testOriginalImage(): void
    {
        self::assertSame('<img src="/asset/abc">', $this->transform('<img src="'.self::LINK.'">'));
        self::assertSame(self::SRC_CONFIG, $this->assetConfig);

        self::assertSame('<a href="/asset/abc">', $this->transform('<a href="'.self::LINK.'">'));
        self::assertSame([], $this->assetConfig);
    }

    public function testEditedImageUsesTheSrcConfig(): void
    {
        self::assertSame('<img src="/asset/def">', $this->transform('<img src="'.self::LINK.'&amp;config=c0f1">'));
        self::assertSame(self::SRC_CONFIG, $this->assetConfig);
    }

    public function testEditedImageWithAssetFilePath(): void
    {
        self::assertSame('<img src="/asset/def">', $this->transform('<img src="'.self::LINK.'&config=c0f1">', ['asset_file_path' => true]));
        self::assertSame(['_get_file_path' => true], $this->assetConfig);
    }

    public function testEditedImageWithoutSrc(): void
    {
        self::assertSame('<a href="/asset/def">', $this->transform('<a href="'.self::LINK.'&config=c0f1">'));
        self::assertSame([], $this->assetConfig);
    }

    public function testConfigWithoutEditedImage(): void
    {
        self::assertSame('<img src="/asset/abc">', $this->transform('<img src="'.self::LINK.'&config=c0f2">'));
    }

    public function testInvalidConfigIsIgnored(): void
    {
        self::assertSame('<img src="/asset/abc?foo=bar">', $this->transform('<img src="'.self::LINK.'&config=nope&foo=bar">'));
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

            return '/asset/'.$file['sha1'];
        });
        $assetExtension->method('jsonFromFile')->willReturnMap([
            ['c0f1', ImageEditorSettings::tryFrom(self::SETTINGS)?->toAssetConfig('def', 'image/jpeg')],
            ['c0f2', ['_config_type' => 'image']],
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
