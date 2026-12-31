<?php

declare(strict_types=1);

namespace EMS\CoreBundle\Controller\Wysiwyg;

use EMS\CommonBundle\Common\ImageCrop;
use EMS\CommonBundle\Helper\EmsFields;
use EMS\CommonBundle\Routes as CommonRoutes;
use EMS\CommonBundle\Storage\NotFoundException;
use EMS\CommonBundle\Storage\Processor\Config;
use EMS\CommonBundle\Storage\Service\StorageInterface;
use EMS\CommonBundle\Storage\StorageManager;
use EMS\CommonBundle\Twig\AssetExtension;
use EMS\Helpers\Standard\Json;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Exception\ExceptionInterface;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Component\Routing\RequestContext;
use Symfony\Component\Routing\RouterInterface;

readonly class ImageCropController
{
    private const string ROUTE_FILE_VIEW = 'ems_file_view';
    private const string ROUTE_FILE_VIEW_ALIAS = 'ems.file.view';

    public function __construct(
        private RouterInterface $router,
        private StorageManager $storageManager,
        private AssetExtension $assetExtension,
    ) {
    }

    public function __invoke(Request $request): JsonResponse
    {
        if ($request->isMethod(Request::METHOD_POST)) {
            return $this->crop($request);
        }

        $image = $this->getImage($request, $request->query->getString('src'));

        return new JsonResponse([
            'url' => $this->router->generate(self::ROUTE_FILE_VIEW, [
                'sha1' => $image['hash'],
                'name' => $image['name'],
                'type' => $image['type'],
            ]),
            'crop' => $image['crop']?->__toString(),
        ]);
    }

    private function crop(Request $request): JsonResponse
    {
        try {
            $data = Json::decode($request->getContent());
        } catch (\Throwable $throwable) {
            throw new BadRequestHttpException('Invalid JSON', $throwable);
        }

        $src = $data['src'] ?? null;
        $crop = ImageCrop::tryFrom($data['crop'] ?? null);
        if (!\is_string($src) || null === $crop) {
            throw new BadRequestHttpException('Invalid src or crop');
        }

        $image = $this->getImage($request, $src);
        $config = $crop->toAssetConfig($image['type']);
        $this->storageManager->saveConfig($config, StorageInterface::STORAGE_USAGE_ASSET);

        return new JsonResponse([
            'url' => $this->assetExtension->assetPath([
                EmsFields::CONTENT_FILE_HASH_FIELD => $image['hash'],
                EmsFields::CONTENT_FILE_NAME_FIELD => $image['name'],
                EmsFields::CONTENT_MIME_TYPE_FIELD => $image['type'],
            ], $config, referenceType: UrlGeneratorInterface::ABSOLUTE_PATH),
        ]);
    }

    /**
     * @return array{hash: string, name: string, type: string, crop: ?ImageCrop}
     */
    private function getImage(Request $request, string $src): array
    {
        $url = \parse_url($src);
        $path = $url['path'] ?? '';
        $baseUrl = $request->getBaseUrl();
        if (false === $url || isset($url['host']) || !\str_starts_with($path, $baseUrl.'/')) {
            throw new BadRequestHttpException('The image is not an elasticMS asset');
        }
        \parse_str($url['query'] ?? '', $query);

        $match = $this->match(\substr($path, \strlen($baseUrl)));
        [$hash, $name, $crop] = match ($match['_route'] ?? null) {
            self::ROUTE_FILE_VIEW, self::ROUTE_FILE_VIEW_ALIAS => [$match['sha1'], $query['name'] ?? null, null],
            CommonRoutes::ASSET->value => [$match['hash'], $match['filename'], $this->getCrop($match['hash_config'])],
            default => throw new BadRequestHttpException('The image is not an elasticMS asset'),
        };

        if (!$this->storageManager->head($hash)) {
            throw new NotFoundHttpException(\sprintf('Image %s not found', $hash));
        }
        $type = $this->assetExtension->imageInfo($hash)['mimeType'] ?? '';
        if (!ImageCrop::supports($type)) {
            throw new BadRequestHttpException('This file can not be cropped');
        }

        return [
            'hash' => $hash,
            'name' => Config::fixFileExtension(\is_string($name) && '' !== $name ? $name : 'image', $type),
            'type' => $type,
            'crop' => $crop,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function match(string $path): array
    {
        $context = $this->router->getContext();
        $this->router->setContext(new RequestContext(host: $context->getHost(), scheme: $context->getScheme()));

        try {
            return $this->router->match($path);
        } catch (ExceptionInterface $exception) {
            throw new BadRequestHttpException('The image is not an elasticMS asset', $exception);
        } finally {
            $this->router->setContext($context);
        }
    }

    private function getCrop(string $configHash): ?ImageCrop
    {
        try {
            $config = $this->storageManager->getConfig($configHash);
        } catch (NotFoundException) {
            return null;
        }

        return \is_array($config) ? ImageCrop::fromAssetConfig($config) : null;
    }
}
