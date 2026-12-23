import 'server-only';

import type { ReactElement } from 'react';

import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { ImageResponse } from 'next/og';

import type { PageCopy } from './metadata';
import { cardSize } from './metadata';
import { excerpt, headline } from './typography';

function fonts() {
  return Promise.all([
    readFile(
      join(
        process.cwd(),
        '../../packages/social-cards/fonts/montserrat-latin-500-normal.woff'
      )
    ),
    readFile(
      join(
        process.cwd(),
        '../../packages/social-cards/fonts/montserrat-latin-800-normal.woff'
      )
    ),
  ]);
}

const publicHeaders = {
  'Content-Type': 'image/png',
  'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
  'X-Content-Type-Options': 'nosniff',
};

/** Restore the PNG headers after Next has cached just the image bytes. */
export function publicPng(data: ArrayBuffer) {
  return new Response(data, { headers: publicHeaders });
}

/** Use the same local fonts and dimensions for both static and per-article cards. */
async function image(element: ReactElement, privateCache = false) {
  const [medium, heavy] = await fonts();
  return new ImageResponse(element, {
    ...cardSize,
    fonts: [
      { name: 'Montserrat', data: medium, weight: 500, style: 'normal' },
      { name: 'Montserrat', data: heavy, weight: 800, style: 'normal' },
    ],
    headers: privateCache
      ? { ...publicHeaders, 'Cache-Control': 'private, no-store' }
      : publicHeaders,
  });
}

const frame = {
  ...cardSize,
  position: 'relative',
  display: 'flex',
  fontFamily: 'Montserrat',
  fontWeight: 500,
  color: '#faf6f4',
  backgroundColor: '#201b30',
  overflow: 'hidden',
} as const;

const stars = [
  [42, 127, 2],
  [74, 47, 3],
  [163, 86, 1.8],
  [317, 59, 2],
  [534, 91, 3],
  [634, 34, 2],
  [760, 114, 2],
  [685, 225, 2],
  [593, 454, 1.8],
  [48, 438, 2],
  [852, 54, 3],
  [1135, 81, 3],
  [1145, 481, 4],
  [955, 539, 2],
  [708, 479, 2],
  [510, 503, 3],
  [1128, 346, 1.8],
  [1179, 183, 1.8],
  [388, 130, 1.8],
  [884, 580, 3],
  [647, 532, 1.7],
  [438, 87, 1.6],
  [202, 475, 2],
  [1063, 53, 1.6],
  [325, 578, 1.8],
] as const;

/** Fixed coordinates make captures deterministic and keep stars clear of the main type. */
function Sky({
  color,
  portrait = false,
}: {
  color: string;
  portrait?: boolean;
}) {
  return (
    <svg
      width="1200"
      height="630"
      viewBox="0 0 1200 630"
      style={{ position: 'absolute', left: 0, top: 0 }}>
      {stars.map(([x, y, r]) => (
        <circle
          key={x}
          cx={x}
          cy={y}
          r={r}
          fill="#efe9ff"
          opacity={portrait && y > 365 ? 0 : 0.53}
        />
      ))}
      {!portrait && (
        <g fill="none" stroke={color}>
          <ellipse
            cx="929"
            cy="311"
            rx="238"
            ry="237"
            opacity="0.22"
            strokeDasharray="5 9"
            strokeWidth="2"
          />
          <ellipse
            cx="934"
            cy="310"
            rx="329"
            ry="124"
            transform="rotate(-27 934 310)"
            opacity="0.44"
            strokeWidth="2"
          />
          <ellipse
            cx="934"
            cy="310"
            rx="350"
            ry="148"
            transform="rotate(-27 934 310)"
            opacity="0.16"
          />
          <circle cx="723" cy="193" r="8" fill={color} />
          <circle cx="1054" cy="516" r="5" fill="#ffb799" />
        </g>
      )}
      {[
        [658, 128, 1],
        [1134, 196, 0.65],
        [701, 389, 0.5],
        [1035, 69, 0.48],
      ].map(([x, y, s]) => (
        <path
          key={x}
          transform={`translate(${x} ${y}) scale(${s})`}
          d="M0 -17 Q2 -2 14 0 Q2 2 0 17 Q-2 2 -14 0 Q-2 -2 0 -17"
          fill={color}
        />
      ))}
    </svg>
  );
}

function Signature({ label, color }: { label: string; color: string }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        color,
        fontSize: 26,
        fontWeight: 800,
        letterSpacing: -0.8,
      }}>
      <svg
        width="46"
        height="38"
        viewBox="0 0 46 38"
        style={{ marginRight: 13 }}>
        <circle cx="23" cy="19" r="14" fill={color} />
        <ellipse
          cx="23"
          cy="19"
          rx="23"
          ry="6"
          transform="rotate(-25 23 19)"
          stroke="#201b30"
          strokeWidth="6"
          fill="none"
        />
        <ellipse
          cx="23"
          cy="19"
          rx="23"
          ry="6"
          transform="rotate(-25 23 19)"
          stroke={color}
          strokeWidth="2.5"
          fill="none"
        />
      </svg>
      {label}
    </div>
  );
}

export interface AppBrand {
  name: string;
  host: string;
  accent: string;
  glow: string;
}

/** Only read the prepared PNG from this app. Its IHDR contains the natural size. */
async function mascotArt() {
  const data = await readFile(join(process.cwd(), 'build/social/mascot.png'));
  return {
    src: 'data:image/png;base64,' + data.toString('base64'),
    width: data.readUInt32BE(16),
    height: data.readUInt32BE(20),
  };
}

export async function appCard(
  brand: AppBrand,
  copy: PageCopy,
  article = false
) {
  const art = await mascotArt();
  const { lines, size } = headline(copy.title, brand.name);
  const description = excerpt(copy.caption ?? copy.description);
  const label = copy.title === brand.name ? 'Bubbles-Verse' : brand.name;
  return image(
    <div
      style={{
        ...frame,
        backgroundImage:
          'radial-gradient(circle at 79% 47%, ' +
          brand.glow +
          ' 0%, #201b30 50%)',
      }}>
      <Sky color={brand.accent} />
      <div style={{ position: 'absolute', left: 72, top: 60, display: 'flex' }}>
        <Signature label={label} color={brand.accent} />
      </div>
      <div
        style={{
          position: 'absolute',
          left: 76,
          top: 126,
          height: 352,
          width: 616,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}>
        {lines.map((line, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              fontSize: size,
              fontWeight: 800,
              letterSpacing: -size * 0.047,
              lineHeight: 1.04,
              whiteSpace: 'nowrap',
            }}>
            {line}
          </div>
        ))}
        <div style={{ height: 26, display: 'flex' }} />
        {description.map((line, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              fontSize: 28,
              letterSpacing: -0.45,
              lineHeight: 1.35,
              color: '#ddd6eb',
              whiteSpace: 'nowrap',
            }}>
            {line}
          </div>
        ))}
      </div>
      <img
        {...art}
        alt=""
        style={{
          position: 'absolute',
          left: 931 - art.width / 2,
          top: 308 - art.height / 2,
        }}
      />
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          bottom: 62,
          left: 77,
          alignItems: 'center',
          color: brand.accent,
          fontSize: 23,
          letterSpacing: -0.4,
        }}>
        {brand.host}
        <svg
          width="24"
          height="24"
          style={{ marginLeft: 12 }}
          viewBox="0 0 24 24">
          <path
            d="M5 19L19 5M6 5H19V18"
            fill="none"
            stroke={brand.accent}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    </div>,
    article
  );
}

/** One public portrait per language, independent of the current draft or any personal contact details. */
export async function profileCard(language: 'de' | 'en') {
  const [photo, city] = await Promise.all([
    readFile(join(process.cwd(), 'build/social/portrait.jpg')),
    readFile(join(process.cwd(), 'build/social/skyline.jpg')),
  ]);
  const de = language === 'de';
  return image(
    <div style={frame}>
      <img
        alt=""
        src={'data:image/jpeg;base64,' + city.toString('base64')}
        width={1200}
        height={400}
        style={{ position: 'absolute', left: 0, bottom: 0 }}
      />
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          left: 0,
          top: 202,
          width: 1200,
          height: 144,
          backgroundImage:
            'linear-gradient(to bottom,#201b30 28%,rgba(32,27,48,0) 100%)',
        }}
      />
      <Sky color="#ffac98" portrait />
      <div style={{ display: 'flex', position: 'absolute', left: 72, top: 57 }}>
        <Signature label="mrbubbles-src.dev" color="#ffac98" />
      </div>
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          left: 73,
          top: 117,
          width: 660,
          flexDirection: 'column',
        }}>
        <div style={{ display: 'flex', fontSize: 53, letterSpacing: -2.2 }}>
          {de ? 'Hey, ich bin' : 'Hey, I’m'}
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 122,
            color: '#d3b9ff',
            fontWeight: 800,
            letterSpacing: -7.5,
            lineHeight: 1.08,
          }}>
          Manuel<span style={{ color: '#ffac98' }}>.</span>
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 28,
            color: '#e6def2',
            letterSpacing: -0.5,
            marginTop: 16,
          }}>
          {de
            ? 'Ich entwickle Web-Apps und unterrichte.'
            : 'I build web apps and teach people to code.'}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          left: 747,
          top: 82,
          backgroundColor: '#f6f1e9',
          padding: 14,
          flexDirection: 'column',
          transform: 'rotate(5deg)',
          boxShadow: '0px 15px 34px rgba(13,10,26,0.48)',
        }}>
        <img
          src={'data:image/jpeg;base64,' + photo.toString('base64')}
          alt=""
          width={334}
          height={372}
        />
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 7,
            height: 51,
            fontWeight: 800,
            fontSize: 29,
            letterSpacing: -1.1,
            color: '#3b2e51',
          }}>
          MrBubbles
        </div>
        <div
          style={{
            display: 'flex',
            position: 'absolute',
            left: 111,
            top: -17,
            width: 136,
            height: 39,
            backgroundColor: 'rgba(214,191,255,0.84)',
            transform: 'rotate(-9deg)',
          }}
        />
      </div>
    </div>
  );
}
