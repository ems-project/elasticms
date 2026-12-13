<?php

declare(strict_types=1);

namespace EMS\CoreBundle\Command\Xliff;

use EMS\CoreBundle\Command\AbstractCoreCommand;
use EMS\CoreBundle\Commands;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Input\InputArgument;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

#[AsCommand(
    name: Commands::XLIFF_PRETRANSLATE,
    description: 'Pre-translate an XLIFF file using the translations of an already translated XLIFF file.',
    hidden: false
)]
final class PreTranslateCommand extends AbstractCoreCommand
{
    public const string ARGUMENT_XLIFF_FILE = 'xliff-file';
    public const string ARGUMENT_TRANSLATED_XLIFF_FILE = 'translated-xliff-file';
    public const string OPTION_OUTPUT = 'output';
    public const string OPTION_REPORT = 'report';

    private string $xliffFilename;
    private string $translatedXliffFilename;
    private string $outputFilename;
    private ?string $reportFilename = null;

    #[\Override]
    protected function configure(): void
    {
        $this
            ->addArgument(self::ARGUMENT_XLIFF_FILE, InputArgument::REQUIRED, 'XLIFF file to pre-translate')
            ->addArgument(self::ARGUMENT_TRANSLATED_XLIFF_FILE, InputArgument::REQUIRED, 'Already translated XLIFF file used as translation memory')
            ->addOption(self::OPTION_OUTPUT, null, InputOption::VALUE_REQUIRED, 'Path of the pre-translated XLIFF file to generate')
            ->addOption(self::OPTION_REPORT, null, InputOption::VALUE_REQUIRED, 'Path of the JSON report to generate')
        ;
    }

    #[\Override]
    protected function initialize(InputInterface $input, OutputInterface $output): void
    {
        parent::initialize($input, $output);

        $this->io->title('EMS Core - XLIFF - Pre-translate');

        $this->xliffFilename = $this->getArgumentString(self::ARGUMENT_XLIFF_FILE);
        $this->translatedXliffFilename = $this->getArgumentString(self::ARGUMENT_TRANSLATED_XLIFF_FILE);
        $output = $this->getOptionStringNull(self::OPTION_OUTPUT);
        if (null === $output) {
            throw new \RuntimeException(\sprintf('The %s option is required', self::OPTION_OUTPUT));
        }
        $this->outputFilename = $output;
        $this->reportFilename = $this->getOptionStringNull(self::OPTION_REPORT);
    }

    #[\Override]
    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $this->io->text(\sprintf('Pre-translating %s with %s', $this->xliffFilename, $this->translatedXliffFilename));

        // TODO: load both XLIFF files, copy matching translations into the source file,
        // write the result to $this->outputFilename and the JSON report to $this->reportFilename.

        return self::EXECUTE_SUCCESS;
    }
}
