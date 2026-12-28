const hosts = {
  teacherbuddy: {
    local: 'teacherbuddy.mrbubbles.test:3002',
    public: 'teacherbuddy.mrbubbles-src.dev',
  },
  'the-coding-vault': {
    local: 'vault.mrbubbles.test:3001',
    public: 'thecodingvault.mrbubbles-src.dev',
  },
  'it-counts': {
    local: 'itcounts.mrbubbles.test:3003',
    public: 'it-counts.mrbubbles-src.dev',
  },
  website: {
    local: 'website.mrbubbles.test:3000',
    public: 'mrbubbles-src.dev',
  },
  dashboard: {
    local: 'dashboard.mrbubbles.test:3004',
    public: 'dashboard.mrbubbles-src.dev',
  },
} as const;

/** Shared targets for cross-app navigation and public article previews. */
export function appOrigin(app: keyof typeof hosts) {
  const host = hosts[app];
  if (process.env.NODE_ENV !== 'development') return 'https://' + host.public;
  const url = new URL('http://' + host.local);
  const port = new URLSearchParams(
    process.env.NEXT_PUBLIC_BUBBLES_DEV_PORTS
  ).get(app);
  if (port && /^[1-9]\d{0,4}$/.test(port) && Number(port) <= 65535)
    url.port = port;
  return url.origin;
}
