# Documents

## Import

Two commands import data into a content type, creating one document per row:

| Command                  | Source                     |
|--------------------------|----------------------------|
| `emscli:import:file`     | Excel (xlsx) or CSV file   |
| `emscli:import:database` | Database table             |

Both commands share the same options and the same [configuration](#configuration).

### File

```bash
emscli:import:file [options] [--] <file> <content-type>
```

Alias: `emscli:file-reader:import`

| Argument       | Description                   |
|----------------|-------------------------------|
| `file`         | Path to the xlsx or csv file  |
| `content-type` | Name of the target content type |

Additional option:

| Option          | Description                  |
|-----------------|------------------------------|
| `--limit=LIMIT` | Only import the first LIMIT rows |

### Database

```bash
emscli:import:database [options] [--] <table> <content-type>
```

| Argument       | Description                     |
|----------------|---------------------------------|
| `table`        | Name of the database table      |
| `content-type` | Name of the target content type |

### Common options

| Option                    | Default | Description                                                                      |
|---------------------------|---------|----------------------------------------------------------------------------------|
| `--config=CONFIG`         |         | Import configuration: a JSON string, a file path or a file hash. Can be repeated. See [Configuration](#configuration). |
| `--dry-run`               |         | Run the import without saving anything                                           |
| `--merge=MERGE`           | `true`  | `true` merges the row into the existing document, `false` replaces it            |
| `--flush-size=SIZE`       | `100`   | Number of documents sent to the queue per flush                                  |
| `--chunk-size=SIZE`       | `100`   | Number of rows processed per chunk                                               |
| `--scroll-size=SIZE`      | `100`   | Scroll size used when searching existing documents                               |
| `--lazy`                  |         | Only run post-processing on the source element                                   |
| `--digest-field=FIELD`    |         | Field holding the row digest; rows with an unchanged digest are skipped          |
| `--template=TEMPLATE`     |         | Twig template applied to each row, e.g. `@EMSCH/content_type/name.twig`. See [Template](#template). |
| `--template-field=FIELD`  | `body`  | Document field containing the Twig code of the template                          |

### Configuration

The `--config` option accepts a JSON object, given inline, as a file path or as a file hash.
When the option is used multiple times, the configs are merged.

```bash
emscli:import:file data.csv page --config='{"delimiter": ";", "lowercase_headers": true}'
```

| Key                         | Type          | Default          | Description                                                                 |
|-----------------------------|---------------|------------------|-----------------------------------------------------------------------------|
| `default_data`              | object        | `{}`             | Data added to every imported document                                       |
| `delete_missing_documents`  | bool          | `false`          | Delete existing documents that are not present in the import                |
| `query`                     | object\|null  | `null`           | Elasticsearch query limiting the existing documents (e.g. for `delete_missing_documents`) |
| `lowercase_headers`         | bool          | `false`          | Convert the column headers to lowercase                                     |
| `delimiter`                 | string\|null  | `null`           | CSV delimiter, e.g. `;`                                                     |
| `encoding`                  | string\|null  | `null`           | Source file encoding, e.g. `UTF-8`                                          |
| `mime_type`                 | string\|null  | `null`           | Force the mime type of the source file instead of detecting it              |
| `exclude_rows`              | int[]         | `[]`             | Indexes of the rows to skip                                                 |
| `exclude_expression`        | string\|null  | `null`           | Expression evaluated per row; the row is skipped when it returns `true`     |
| `generate_ouuid`            | bool          | `false`          | Generate a new ouuid for each row                                           |
| `generate_hash`             | bool          | `false`          | Generate the ouuid from a hash of the row                                   |
| `ouuid_expression`          | string\|null  | `row['ouuid']`   | Expression returning the ouuid of the row                                   |
| `ouuid_version_expression`  | string\|null  | `null`           | Expression returning the version ouuid of the row                           |
| `ouuid_prefix`              | string\|null  | `null`           | Prefix added to every ouuid                                                 |
| `align_environments`        | object[]      | `[]`             | Environments to align after the import, see below                           |

Expressions use the Symfony Expression Language, with the current row available as `row`.

#### align_environments

Each item requires a `source` and a `target` environment name:

```json
{
  "align_environments": [
    { "source": "preview", "target": "live" }
  ]
}
```

#### Example

```json
{
  "default_data": { "page": "page:5a9a6d650ca536e58bb22a5c88084be4239e0eb8" },
  "delimiter": ";",
  "lowercase_headers": true,
  "exclude_expression": "row['status'] == 'draft'",
  "ouuid_expression": "row['id']",
  "ouuid_prefix": "product-",
  "delete_missing_documents": true,
  "align_environments": [
    { "source": "preview", "target": "live" }
  ]
}
```

### Template

The `--template` option points to a Twig template (by emsLink) that can enrich the import. It may define two blocks;
both must render nothing or valid JSON.

| Block     | Rendered            | Available variables                            |
|-----------|---------------------|------------------------------------------------|
| `context` | Once, before import | `config` (the import configuration)            |
| `row`     | For each row        | `row` and every key returned by `context`      |

The JSON rendered by `row` replaces the row data. During post-processing it is available in `_sync_data`.

#### Example

For a specific page, extra data is read from a second CSV file and added to each row as `csvData`:

```twig
{%- block context -%}
    {%- set page = config.defaultData.page -%}
    {%- set context = { page: page } -%}

    {%- if page == 'page:5a9a6d650ca536e58bb22a5c88084be4239e0eb8' -%}
        {%- set csvData = ems_file_reader_cells('54b0a6065900bca2077fac89c079161a7c52d971', { 'delimiter': ';' }) -%}
        {%- set context = context|merge({ csvData: csvData|column(null, 'id') }) -%}
    {%- endif -%}

    {{- context|json_encode|raw -}}
{%- endblock context -%}

{%- block row -%}
    {%- if page == 'page:5a9a6d650ca536e58bb22a5c88084be4239e0eb8' -%}
        {{- row|merge({ csvData: csvData.(row.id) })|json_encode|raw -}}
    {%- endif -%}
{%- endblock row -%}
```
## Update

```bash
php bin\console emscli:documents:update --help
Description:
  Update documents form excel or csv with custom configuration

Usage:
  emscli:documents:update [options] [--] <config-file-path> <data-file-path>

Arguments:
  config-file                        Config file
  data-file                          Data file

Options:
      --data-offset=DATA-OFFSET            Offset data [default: 0]
      --data-length=DATA-LENGTH            Length data to parse
      --data-skip-first[=DATA-SKIP-FIRST]  Skip data header [default: true]
      --dry-run                            Skip updating documents [default: false]
```

### Arguments

| Name        | Description                               |
| ----------- | ----------------------------------------- |
| config-file | path to the [config](#update-config-file) |
| data-file   | path to the data file (excel or csv)      |

### Options

| Name            | Description                                                              |
| --------------- | ------------------------------------------------------------------------ |
| data-offset     | After the data is loading we can provide a offset (is uses \array_slice) |
| data-length     | After the data is loading we can provide a length (is uses \array_slice) |
| data-skip-first | If the data file contains a header row, also needed when using offset.   |

### Update Config file

| Option (path)                     | Description                                                            |
| --------------------------------- | ---------------------------------------------------------------------- |
| update.contentType **[required]** | The target contentType for updating                                    |
| update.indexEmsId **[required]**  | The column index that contains the ouuid for updating. (first = **0**) |
| update.collectionField            | Data, for a same ouuid, are saved as collection for the given field    |
| update.mapping[]                  | Provide a mapping array between document and data file                 |
| update.mapping[].field            | The document field name                                                |
| update.mapping[].indexDataColumn  | The data value column index (first = **0**)                            |
| dataColumns[]                     | [see data columns](#update-config-data-columns)                        |

#### Example update page contentType

- The first column (0) contains a valid emsId (page:ouuid)
- The second column (1) equals the update value for the page title field.
- The third column (2) equals the update value for the page description field.

```json
{
    "update": {
        "contentType": "page",
        "indexEmsId": 0,
        "mapping": [
            { "field": "title", "indexDataColumn": 1 },
            { "field": "description", "indexDataColumn": 2 }
        ]
    }
}
```

### Update config data columns

Provide dataColumns for transforming the provided data by row.

#### BusinessId dataColumn

DataColumn of the type **businessId** are used for replacing business data by valid emsId. Necessary
if the data file does not contain emsIds for **update.indexEmsId** or
**update.mapping[].indexDataColumn**

| Option                                       | Description                                                             |
| -------------------------------------------- | ----------------------------------------------------------------------- |
| dataColumns[].index **[required]**           | the column index in the data file (starts a **0**)                      |
| dataColumns[].type **[required]**            | **businessId**                                                          |
| dataColumns[].contentType **[required]**     | the data value comes from this contentType                              |
| dataColumns[].field **[required]**           | the data value comes from this field inside the contentType             |
| dataColumns[].scrollSize [default=1000]      | for performance we scroll overall documents and build an internal array |
| dataColumns[].scrollMust [default=null]      | add a must query for scrolling                                          |
| dataColumns[].removeNotFound [default=false] | after transforming remove all not valid emsIds                          |

##### Example

Data file contains products and new category codes. The first column (0) contains the product code
and the 4th column contains a category code.

For updating the products we need an emsId for the products and category (dataLink). The data can
contain not existing category codes, do not update them (removeNotFound=true). Also the example will
only update active products by the scrollMust option.

```json
{
    "update": {
        "contentType": "product",
        "indexEmsId": 0,
        "mapping": [{ "field": "category", "indexDataColumn": 3 }]
    },
    "dataColumns": [
        {
            "index": 0,
            "type": "businessId",
            "field": "code",
            "contentType": "product",
            "removeNotFound": true,
            "scrollSize": 2000,
            "scrollMust": [{ "term": { "active": { "value": true } } }]
        },
        {
            "index": 3,
            "type": "businessId",
            "field": "code",
            "contentType": "product_category",
            "scrollSize": 2000,
            "removeNotFound": true
        }
    ]
}
```
