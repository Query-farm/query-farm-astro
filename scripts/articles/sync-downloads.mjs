import {readFile,writeFile} from 'node:fs/promises';
import {queryFarmSetupSql} from '../../src/data/query-farm-repository.ts';
const root=new URL('../../',import.meta.url);
for(const slug of ['fuzzy-matching-duckdb','compare-parquet-duckdb','duckdb-postgresql-query-pushdown']){
 const d=JSON.parse(await readFile(new URL(`src/data/tutorials/${slug}.json`,root)));
 const prefix=d.extension==='rapidfuzz'?`-- DuckDB 2.0.1 or later: register the repository, install and load.\n${queryFarmSetupSql('rapidfuzz')}\n\n`:'';
 await writeFile(new URL(`public/media/posts/${slug}/setup.sql`,root),d.setup);
 await writeFile(new URL(`public/media/posts/${slug}/walkthrough.sql`,root),prefix+d.setup+'\n'+d.examples.map(e=>'-- '+e.title+'\n'+e.sql).join('\n\n')+'\n');
}
