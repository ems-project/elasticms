<?php

declare(strict_types=1);

namespace EMS\CoreBundle\Core\Xliff;

final readonly class PreTranslateCount
{
    public function __construct(public int $segments = 0, public int $words = 0)
    {
    }
}
