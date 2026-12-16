import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const files = ['fank-ci-hd.png', ...['desktop', 'mobile'].flatMap(device =>
  ['poster.png', 'frames.bin'].map(part => `fank-teaser-${device}-${part}`))];

await Promise.all(files.map(async file => {
  const asset = JSON.parse(await readFile(`src/assets/${file}.asset.json`, 'utf8'));
  if (!/^[0-9a-f-]{36}$/.test(asset.asset_id) ||
      asset.url !== `/__l5e/assets-v1/${asset.asset_id}/${file}`) throw Error('Invalid media path');
  const dest = 'public' + asset.url;
  const origin = process.env.LOVABLE_ORIGIN || `https://id-preview--${asset.project_id}.lovable.app`;
  const data = await readFile(dest).catch(async err => {
    if (err.code !== 'ENOENT') throw err;
    try {
      const res = await fetch(new URL(asset.url, origin), {signal: AbortSignal.timeout(45000)});
      if (!res.ok) throw Error('HTTP ' + res.status);
      return Buffer.from(await res.arrayBuffer());
    } catch (error) {
      console.warn(file, error.message);
    }
  });
  const valid = data?.length === asset.size && (file.endsWith('.png')
    ? data.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    : data.includes('WEBP'));
  if (!valid) {
    if (process.env.LOVABLE_ORIGIN) throw Error('Missing media: ' + file);
    console.warn('::warning::Missing Lovable media: ' + file);
    const group = file.includes('frames') ? 'FILM' : file.includes('poster') ? 'POSTER' : 'LOGO';
    await appendFile(process.env.GITHUB_ENV, `VITE_NO_${group}=1\n`);
    return;
  }
  await mkdir(dirname(dest), {recursive: true});
  await writeFile(dest, data);
}));
