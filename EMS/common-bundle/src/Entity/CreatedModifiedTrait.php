<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Entity;

trait CreatedModifiedTrait
{
    private \DateTimeImmutable $created;
    private \DateTimeImmutable $modified;

    public function updateModified(): void
    {
        $this->modified = new \DateTimeImmutable('now');
    }

    public function getCreated(): \DateTimeImmutable
    {
        return $this->created;
    }

    public function getModified(): \DateTimeImmutable
    {
        return $this->modified;
    }

    public function setCreated(\DateTimeImmutable $created): self
    {
        $this->created = $created;

        return $this;
    }

    public function setModified(\DateTimeImmutable $modified): self
    {
        $this->modified = $modified;

        return $this;
    }
}
