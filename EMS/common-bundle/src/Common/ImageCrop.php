<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Common;

use EMS\CommonBundle\Helper\EmsFields;
use EMS\CommonBundle\Helper\Text\Encoder;
use EMS\Helpers\Html\MimeTypes;

/**
 * Value of the _crop processor option: x,y,width,height,rotate,flipH,flipV.
 * Asset links refer to the processor config: ems://asset:<hash>?type=...&name=...&config=<config hash>.
 *
 * The source image is first flipped, then rotated clockwise and finally cropped.
 */
final readonly class ImageCrop implements \Stringable
{
    public const string QUERY_PARAMETER = 'config';
    private const string PATTERN = '/\A(?P<x>\d{1,6}),(?P<y>\d{1,6}),(?P<width>[1-9]\d{0,5}),(?P<height>[1-9]\d{0,5}),(?P<rotate>0|90|180|270),(?P<flipH>[01]),(?P<flipV>[01])\z/';
    private const array IMAGE_FORMATS = [
        MimeTypes::IMAGE_JPEG->value => EmsFields::ASSET_CONFIG_JPEG_IMAGE_FORMAT,
        MimeTypes::IMAGE_PNG->value => EmsFields::ASSET_CONFIG_PNG_IMAGE_FORMAT,
        MimeTypes::IMAGE_WEBP->value => EmsFields::ASSET_CONFIG_WEBP_IMAGE_FORMAT,
    ];

    private function __construct(
        public int $x,
        public int $y,
        public int $width,
        public int $height,
        public int $rotate,
        public bool $flipHorizontal,
        public bool $flipVertical,
    ) {
    }

    #[\Override]
    public function __toString(): string
    {
        return \implode(',', [
            $this->x,
            $this->y,
            $this->width,
            $this->height,
            $this->rotate,
            (int) $this->flipHorizontal,
            (int) $this->flipVertical,
        ]);
    }

    public static function fromString(string $crop): self
    {
        if (1 !== \preg_match(self::PATTERN, $crop, $match)) {
            throw new \InvalidArgumentException(\sprintf('Invalid image crop "%s"', $crop));
        }

        return new self(
            x: (int) $match['x'],
            y: (int) $match['y'],
            width: (int) $match['width'],
            height: (int) $match['height'],
            rotate: (int) $match['rotate'],
            flipHorizontal: '1' === $match['flipH'],
            flipVertical: '1' === $match['flipV'],
        );
    }

    public static function tryFrom(mixed $crop): ?self
    {
        try {
            return \is_string($crop) ? self::fromString($crop) : null;
        } catch (\InvalidArgumentException) {
            return null;
        }
    }

    /**
     * @param array<mixed> $config
     */
    public static function fromAssetConfig(array $config): ?self
    {
        return self::tryFrom($config[EmsFields::ASSET_CONFIG_CROP] ?? null);
    }

    /**
     * @param array<mixed> $query
     */
    public static function getLinkConfigHash(array $query): ?string
    {
        $mimeType = $query['type'] ?? null;
        $configHash = $query[self::QUERY_PARAMETER] ?? null;
        if (!\is_string($mimeType) || !self::supports($mimeType) || !\is_string($configHash)) {
            return null;
        }

        return 1 === \preg_match('/\A[a-f0-9]+\z/', $configHash) ? $configHash : null;
    }

    /**
     * Parameters of the asset route for a link with a config.
     *
     * @param array<mixed> $query
     *
     * @return array{hash_config: string, hash: string, filename: string}|null
     */
    public static function getLinkRouteParameters(string $hash, array $query): ?array
    {
        if (null === $configHash = self::getLinkConfigHash($query)) {
            return null;
        }
        $name = \is_string($query['name'] ?? null) ? \basename($query['name']) : '';

        return [
            'hash_config' => $configHash,
            'hash' => $hash,
            'filename' => new Encoder()->slug(text: '' === $name ? 'image' : $name, preserveFileExtension: true)->toString(),
        ];
    }

    public static function supports(string $mimeType): bool
    {
        return isset(self::IMAGE_FORMATS[$mimeType]);
    }

    /**
     * Processor config generating the cropped image in its original size and format.
     *
     * @return array<string, int|string>
     */
    public function toAssetConfig(string $mimeType): array
    {
        return [
            EmsFields::ASSET_CONFIG_TYPE => EmsFields::ASSET_CONFIG_TYPE_IMAGE,
            EmsFields::ASSET_CONFIG_CROP => (string) $this,
            EmsFields::ASSET_CONFIG_MIME_TYPE => $mimeType,
            EmsFields::ASSET_CONFIG_WIDTH => 0,
            EmsFields::ASSET_CONFIG_HEIGHT => 0,
            EmsFields::ASSET_CONFIG_QUALITY => 90,
            EmsFields::ASSET_CONFIG_IMAGE_FORMAT => self::IMAGE_FORMATS[$mimeType] ?? throw new \InvalidArgumentException(\sprintf('Unsupported image type "%s"', $mimeType)),
        ];
    }
}
