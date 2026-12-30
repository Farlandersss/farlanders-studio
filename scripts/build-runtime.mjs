// Node 24 fallback for offline experiments. Erases types; does not type-check.
import {stripTypeScriptTypes} from 'node:module';
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
for(const file of readdirSync('src').filter(f=>f.endsWith('.ts'))){
 writeFileSync('web/'+file.replace(/\.ts$/,'.js'),stripTypeScriptTypes(readFileSync('src/'+file,'utf8'),{mode:'transform'}));
}
