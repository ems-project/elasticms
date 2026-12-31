<?php

declare(strict_types=1);

namespace EMS\CommonBundle\Tests\Unit\Command\Admin;

use EMS\CommonBundle\Command\Admin\BackupCommand;
use EMS\CommonBundle\Common\Admin\AdminHelper;
use EMS\CommonBundle\Contracts\CoreApi\CoreApiInterface;
use EMS\CommonBundle\Contracts\CoreApi\Endpoint\File\FileInterface;
use EMS\Helpers\Standard\Json;
use GuzzleHttp\Psr7\Utils;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Console\Application;
use Symfony\Component\Console\Tester\CommandTester;
use Symfony\Component\Filesystem\Filesystem;

final class BackupCommandTest extends TestCase
{
    private string $folder;

    #[\Override]
    protected function setUp(): void
    {
        $this->folder = \sys_get_temp_dir().'/ems-backup-'.\bin2hex(\random_bytes(6));
        new Filesystem()->mkdir([$this->folder.'/admin', $this->folder.'/document/page']);
    }

    #[\Override]
    protected function tearDown(): void
    {
        new Filesystem()->remove($this->folder);
    }

    public function testEditedImagesAreExported(): void
    {
        $config = Json::encode(['_config_type' => 'image', '_image_resized_hash' => \sha1('edited')]);
        $files = [\sha1('original') => 'original', \sha1('edited') => 'edited', \sha1($config) => $config];
        new Filesystem()->dumpFile($this->folder.'/document/page/1.json', Json::encode([
            'body' => \sprintf('<img src="ems://asset:%s?type=image/jpeg&amp;name=photo.jpg&amp;config=%s">', \sha1('original'), \sha1($config)),
        ]));

        $fileApi = $this->createStub(FileInterface::class);
        $fileApi->method('getHashAlgo')->willReturn('sha1');
        $fileApi->method('getStream')->willReturnCallback(static fn (string $hash) => Utils::streamFor($files[$hash]));
        $coreApi = $this->createStub(CoreApiInterface::class);
        $coreApi->method('file')->willReturn($fileApi);
        $coreApi->method('isAuthenticated')->willReturn(true);
        $adminHelper = $this->createStub(AdminHelper::class);
        $adminHelper->method('getCoreApi')->willReturn($coreApi);

        $command = new BackupCommand($adminHelper, $this->folder, []);
        $command->setHelperSet(new Application()->getHelperSet());
        $tester = new CommandTester($command);
        $tester->execute([
            '--export' => true,
            '--assets' => true,
            '--configs-folder' => $this->folder.'/admin',
            '--documents-folder' => $this->folder.'/document',
        ]);

        $exported = \array_map(static fn (string $file): string => (string) \file_get_contents($file), \glob($this->folder.'/assets/*') ?: []);
        self::assertEqualsCanonicalizing(\array_values($files), $exported, $tester->getDisplay());
    }
}
