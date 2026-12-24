// The search for a device by its VID:PID. Run by build.py.
import fs from 'fs';
import assert from 'assert';
const has = eval(fs.readFileSync('app.js', 'utf8').match(/const has = (\(text, w\) => \{[\s\S]*?\n  \});/)[1]);
const entry = 'dongles 0ecb:2125 / 213b / 2127 and their cables 2126 / 219b: read-only. nova (3537:100f, 1040), 1532:0a58';
for (const id of ['0ecb:2125', '0ecb:213b', '0ecb:219b', '3537:1040', '1532:0a58', 'nova']) assert(has(entry, id), id);
for (const id of ['0ecb:9999', '0ecb:0a58', '1234:213b']) assert(!has(entry, id), id);
