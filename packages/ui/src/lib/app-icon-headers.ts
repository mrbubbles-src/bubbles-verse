/** Next versions the public SVG URL. Bound reuse for direct, unversioned requests too. */
export function appIconHeaders() {
  if (process.env.NODE_ENV !== 'production') return [];

  return [
    {
      source: '/icon0.svg',
      headers: [
        {
          key: 'Cache-Control',
          value: 'public, max-age=3600, must-revalidate',
        },
      ],
    },
  ];
}
