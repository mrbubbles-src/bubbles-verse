/* eslint-disable @next/next/no-img-element */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

const wordmark = readFile(join(process.cwd(), 'public/images/homelogo.png'))
  .then((buffer) => `data:image/png;base64,${buffer.toString('base64')}`)
  .catch(() => null);

/** Builds the social preview from the same local wordmark used by the home page. */
export async function GET() {
  const logo = await wordmark;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#201b30',
        flexDirection: 'column',
        color: '#faf6f4',
      }}>
      {logo ? (
        <img src={logo} width={832} height={320} alt="The Coding Vault" />
      ) : (
        <div style={{ fontSize: 64 }}>The Coding Vault</div>
      )}
      <div style={{ fontSize: 32, marginTop: 32 }}>
        Ein Ort für alle deine Coding-Fragen!
      </div>
      <div style={{ fontSize: 24, marginTop: 16, color: '#d3b9ff' }}>
        thecodingvault.mrbubbles-src.dev
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}
