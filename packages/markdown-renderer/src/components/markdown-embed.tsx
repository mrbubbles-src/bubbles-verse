export type MarkdownEmbedProps = {
  embed: string;
  caption?: string;
};

// Player routes emitted by the dashboard and legacy Vault EditorJS configurations.
const playerPaths = new Map<string, RegExp>([
  ['www.youtube.com', /^\/embed\/[\w-]+$/],
  ['www.youtube-nocookie.com', /^\/embed\/[\w-]+$/],
  ['www.facebook.com', /^\/plugins\/post\.php$/],
  ['platform.twitter.com', /^\/embed\/Tweet\.html$/i],
  ['codepen.io', /^\/[\w-]+\/embed\/[\w-]+\/?$/],
  ['gfycat.com', /^\/ifr\/[a-z]+$/i],
  ['player.twitch.tv', /^\/$/],
]);

/** Match only external player routes. User-authored pens run under an opaque origin. */
function getPlayer(value: string) {
  const url = URL.parse(value);
  if (
    !url ||
    url.protocol !== 'https:' ||
    url.port ||
    url.username ||
    url.password ||
    !playerPaths.get(url.hostname)?.test(url.pathname)
  )
    return null;

  // Provider-owned players use their own site's storage. Never grant that to custom code.
  const sandbox =
    url.hostname === 'codepen.io'
      ? 'allow-scripts'
      : 'allow-scripts allow-same-origin allow-presentation';
  return { src: url.href, sandbox };
}

/** Return whether a stored URL targets an HTTPS player supported by the editors. */
export function isAllowedEmbedUrl(value: string) {
  return getPlayer(value) !== null;
}

/**
 * Render responsive iframe embeds with the reference caption treatment.
 *
 * @param props - Embed URL plus optional caption.
 * @returns Framed video or iframe block.
 */
export function MarkdownEmbed({ embed, caption }: MarkdownEmbedProps) {
  const player = getPlayer(embed);
  if (!player) {
    // Older EditorJS Gist blocks stored an HTML wrapper around a public Gist URL.
    const gist = /^data:text\/html[;,]/i.test(embed)
      ? /https:\/\/gist\.github\.com\/([a-z\d-]+\/[a-f\d]+)\.js["']/i.exec(
          embed
        )
      : null;
    return gist ? (
      <a href={`https://gist.github.com/${gist[1]}`}>
        {caption || 'GitHub Gist'}
      </a>
    ) : caption ? (
      <p>{caption}</p>
    ) : null;
  }

  return (
    <div className="mx-auto mb-4 aspect-video w-full max-w-3xl">
      <iframe
        src={player.src}
        title={caption || 'Embedded Video'}
        allow="autoplay; encrypted-media; picture-in-picture"
        sandbox={player.sandbox}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className="h-full w-full rounded-md shadow-md"
      />
      {caption ? (
        <p className="mt-1 text-center text-sm text-gray-600">{caption}</p>
      ) : null}
    </div>
  );
}
