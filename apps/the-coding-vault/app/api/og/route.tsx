/* eslint-disable @next/next/no-img-element */

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';

/** Builds the social preview from the same local wordmark used by the home page. */
export async function GET() {
  const logo = await readFile(
    join(process.cwd(), 'public/images/homelogo.png')
  );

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
      <img
        src={`data:image/png;base64,${logo.toString('base64')}`}
          width={832}
          height={320}
        alt="The Coding Vault"
      />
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
