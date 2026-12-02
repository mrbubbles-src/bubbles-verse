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

/** Returns whether a stored URL targets an HTTPS player supported by the editors. */
export function isAllowedEmbedUrl(value: string): boolean {
  const url = URL.parse(value);
  return Boolean(
    url &&
    url.protocol === 'https:' &&
    !url.port &&
    !url.username &&
    !url.password &&
    playerPaths.get(url.hostname)?.test(url.pathname)
  );
}

/**
 * Render responsive iframe embeds with the reference caption treatment.
 *
 * @param props - Embed URL plus optional caption.
 * @returns Framed video or iframe block.
 */
export function MarkdownEmbed({ embed, caption }: MarkdownEmbedProps) {
  if (!isAllowedEmbedUrl(embed)) {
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
        src={embed}
        title={caption || 'Embedded Video'}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        sandbox="allow-scripts allow-same-origin allow-presentation"
        allowFullScreen
        className="roundend-md h-full w-full rounded-md shadow-md"
      />
      {caption ? (
        <p className="mt-1 text-center text-sm text-gray-600">{caption}</p>
      ) : null}
    </div>
  );
}
