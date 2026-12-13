<?php

declare(strict_types=1);

namespace EMS\CoreBundle\Core\Xliff;

use EMS\Helpers\File\File;
use EMS\Helpers\Standard\Json;

final class PreTranslateReport
{
    private int $documents = 0;
    private int $segments = 0;
    private int $pretranslated = 0;
    private int $pretranslatedWords = 0;
    /** @var array<string, array{segments: int, pretranslated: int, pretranslatedWords: int}> */
    private array $documentStats = [];

    public function addDocument(string $documentId, int $segments, PreTranslateCount $pretranslated = new PreTranslateCount()): void
    {
        ++$this->documents;
        $this->segments += $segments;
        $this->pretranslated += $pretranslated->segments;
        $this->pretranslatedWords += $pretranslated->words;
        $this->documentStats[$documentId] = ['segments' => $segments, 'pretranslated' => $pretranslated->segments, 'pretranslatedWords' => $pretranslated->words];
    }

    public function countDocuments(): int
    {
        return $this->documents;
    }

    public function countSegments(): int
    {
        return $this->segments;
    }

    public function countPretranslated(): int
    {
        return $this->pretranslated;
    }

    public function countPretranslatedWords(): int
    {
        return $this->pretranslatedWords;
    }

    /**
     * @return array{documents: int, segments: int, pretranslated: int, pretranslatedWords: int, details: array<string, array{segments: int, pretranslated: int, pretranslatedWords: int}>}
     */
    public function toArray(): array
    {
        return [
            'documents' => $this->documents,
            'segments' => $this->segments,
            'pretranslated' => $this->pretranslated,
            'pretranslatedWords' => $this->pretranslatedWords,
            'details' => $this->documentStats,
        ];
    }

    public function save(string $filename): void
    {
        File::putContents($filename, Json::encode($this->toArray(), true));
    }
}
