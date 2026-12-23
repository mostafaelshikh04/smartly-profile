/**
 * TEMPORARY diagnostic page (removed after the logo-upload investigation).
 * Runs the real compressLogoFile from src/utils/image.ts against generated
 * images and any file dropped in, and prints every stage's outcome.
 */
import { useEffect, useState } from 'react';
import { compressLogoFile } from '../utils/image';

function canvasFile(kind: 'image/jpeg' | 'image/png' | 'image/webp', name: string): Promise<File> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 80;
    canvas.height = 80;
    const ctx = canvas.getContext('2d');
    if (!ctx) return reject(new Error('no 2d context'));
    ctx.fillStyle = '#00C2FF';
    ctx.fillRect(0, 0, 80, 80);
    ctx.fillStyle = '#0B0B0F';
    ctx.fillRect(10, 10, 40, 40);
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('toBlob returned null for ' + kind));
      resolve(new File([blob], name, { type: kind }));
    }, kind, 0.9);
  });
}

async function stageProbe(file: File): Promise<string> {
  const out: string[] = [];
  // stage 1: createImageBitmap
  if (typeof createImageBitmap === 'function') {
    try {
      const b = await createImageBitmap(file);
      out.push(`createImageBitmap=ok ${b.width}x${b.height}`);
    } catch (e) {
      out.push(`createImageBitmap=FAIL ${(e as Error)?.name}: ${(e as Error)?.message}`);
    }
  } else {
    out.push('createImageBitmap=unavailable');
  }
  // stage 2: <img>
  try {
    const url = URL.createObjectURL(file);
    await new Promise<void>((res, rej) => {
      const img = new Image();
      img.onload = () => res();
      img.onerror = () => rej(new Error('img.onerror'));
      img.src = url;
    });
    out.push('img=ok');
    URL.revokeObjectURL(url);
  } catch (e) {
    out.push(`img=FAIL ${(e as Error)?.message}`);
  }
  // stage 3: canvas encode of whatever decoded
  try {
    const c = await compressLogoFile(file);
    out.push(`pipeline=ok ${c.width}x${c.height} ${c.mimeType} ${c.chars}chars`);
  } catch (e) {
    const err = e as Error;
    out.push(`pipeline=FAIL ${err?.name}: ${err?.message}`);
  }
  return out.join(' | ');
}

export function LogoTestPage() {
  const [lines, setLines] = useState<string[]>([]);
  const push = (s: string) => setLines((prev) => [...prev, s]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cases: Array<[string, File]> = [];
      try {
        cases.push(['generated JPEG', await canvasFile('image/jpeg', 'test.jpg')]);
        cases.push(['generated PNG', await canvasFile('image/png', 'test.png')]);
        cases.push(['generated WEBP', await canvasFile('image/webp', 'test.webp')]);
        const jpeg = await canvasFile('image/jpeg', 'fake.heic');
        cases.push(['JPEG bytes typed image/heic', new File([jpeg], 'fake.heic', { type: 'image/heic' })]);
        const noType = await canvasFile('image/jpeg', 'noext');
        cases.push(['JPEG bytes, empty type', new File([noType], 'noext', { type: '' })]);
      } catch (e) {
        if (!cancelled) push('SETUP FAIL ' + (e as Error).message);
      }
      for (const [label, file] of cases) {
        const probe = await stageProbe(file);
        if (cancelled) return;
        push(`${label} (${file.type || 'no type'}, ${file.size}B): ${probe}`);
      }
      if (!cancelled) push('AUTO TESTS DONE');
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-white p-6">
      <h1 className="text-xl font-bold">Logo pipeline diagnostic</h1>
      <input
        type="file"
        accept="image/*"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          push(`UPLOADED ${file.name} (${file.type || 'no type'}, ${file.size}B)`);
          push('  ' + (await stageProbe(file)));
        }}
      />
      <pre id="log" className="mt-4 whitespace-pre-wrap text-xs">
        {lines.join('\n')}
      </pre>
    </div>
  );
}
