<?php

declare(strict_types=1);

namespace EMS\CoreBundle\Tests\Unit\Controller\Wysiwyg;

use EMS\CommonBundle\Storage\Service\StorageInterface;
use EMS\CommonBundle\Storage\StorageManager;
use EMS\CommonBundle\Twig\AssetExtension;
use EMS\CoreBundle\Controller\Wysiwyg\ImageCropController;
use EMS\Helpers\Standard\Json;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Loader\ClosureLoader;
use Symfony\Component\Routing\RequestContext;
use Symfony\Component\Routing\Route;
use Symfony\Component\Routing\RouteCollection;
use Symfony\Component\Routing\Router;

final class ImageCropControllerTest extends TestCase
{
    private const string CROP = '10,20,300,200,90,0,1';
    private const string VIEW_URL = '/admin/data/file/view/abc?name=photo.jpg&type=image/jpeg';

    /** @var array<mixed> */
    private array $savedConfig = [];

    public function testOpenOriginal(): void
    {
        self::assertSame(['url' => self::VIEW_URL, 'crop' => null], $this->open(self::VIEW_URL));
    }

    public function testOpenCropped(): void
    {
        self::assertSame(['url' => self::VIEW_URL, 'crop' => self::CROP], $this->open('/admin/bundles/data/asset/c0f1/abc/photo.jpg'));
    }

    public function testCrop(): void
    {
        foreach ([self::VIEW_URL, '/admin/bundles/data/asset/c0f1/abc/photo.jpg'] as $src) {
            self::assertSame(['url' => '/cropped/abc/photo.jpg/'.self::CROP], $this->post(['src' => $src, 'crop' => self::CROP]));
            self::assertSame(self::CROP, $this->savedConfig['_crop']);
            self::assertSame('image/jpeg', $this->savedConfig['_mime_type']);
        }
    }

    #[DataProvider('invalidSources')]
    public function testInvalidSource(string $src): void
    {
        $this->expectException(BadRequestHttpException::class);
        $this->open($src);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidSources(): iterable
    {
        yield 'empty' => [''];
        yield 'external' => ['https://example.com/admin/data/file/view/abc'];
        yield 'other base url' => ['/data/file/view/abc'];
        yield 'unknown path' => ['/admin/bundles/logo.png'];
        yield 'other route' => ['/admin/other'];
    }

    public function testInvalidCrop(): void
    {
        $this->expectException(BadRequestHttpException::class);
        $this->post(['src' => self::VIEW_URL, 'crop' => '1,2']);
    }

    public function testUnsupportedType(): void
    {
        $this->expectException(BadRequestHttpException::class);
        $this->open(self::VIEW_URL, 'image/gif');
    }

    public function testMissingFile(): void
    {
        $this->expectException(NotFoundHttpException::class);
        $this->open('/admin/data/file/view/missing');
    }

    /**
     * @return array<mixed>
     */
    private function open(string $src, string $mimeType = 'image/jpeg'): array
    {
        return $this->call('GET', ['src' => $src], null, $mimeType);
    }

    /**
     * @param array<mixed> $data
     *
     * @return array<mixed>
     */
    private function post(array $data): array
    {
        return $this->call('POST', [], Json::encode($data), 'image/jpeg');
    }

    /**
     * @param array<string, string> $query
     *
     * @return array<mixed>
     */
    private function call(string $method, array $query, ?string $content, string $mimeType): array
    {
        $request = Request::create('/admin/wysiwyg/image/crop', $method, $query, server: [
            'SCRIPT_NAME' => '/admin/index.php',
            'SCRIPT_FILENAME' => '/app/admin/index.php',
        ], content: $content);
        $router = new Router(new ClosureLoader(), static function (): RouteCollection {
            $routes = new RouteCollection();
            $routes->add('ems_asset', new Route('/bundles/data/asset/{hash_config}/{hash}/{filename}', methods: ['GET']));
            $routes->add('ems.file.view', new Route('/data/file/view/{sha1}', methods: ['GET', 'HEAD']));
            $routes->add('ems_file_view', new Route('/data/file/view/{sha1}', methods: ['GET', 'HEAD']));
            $routes->add('other', new Route('/other'));

            return $routes;
        }, context: new RequestContext()->fromRequest($request));

        $storageManager = $this->createStub(StorageManager::class);
        $storageManager->method('head')->willReturnCallback(static fn (string $hash): bool => 'abc' === $hash);
        $storageManager->method('saveConfig')->willReturnCallback(function (array $config, int $usageType): string {
            self::assertSame(StorageInterface::STORAGE_USAGE_ASSET, $usageType);
            $this->savedConfig = $config;

            return 'c0f1';
        });
        $storageManager->method('getConfig')->willReturn(['_crop' => self::CROP]);
        $assetExtension = $this->createStub(AssetExtension::class);
        $assetExtension->method('imageInfo')->willReturn(['mimeType' => $mimeType]);
        $assetExtension->method('assetPath')->willReturnCallback(
            static fn (array $file, array $config): string => \sprintf('/cropped/%s/%s/%s', $file['sha1'], $file['filename'], $config['_crop'])
        );

        $response = new ImageCropController($router, $storageManager, $assetExtension)($request);

        return Json::decode((string) $response->getContent());
    }
}
