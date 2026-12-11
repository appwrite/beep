/** The feed serializes each resource as a final paragraph containing one plain Markdown link. */
export function splitResources(markdown: string) {
  const links: { title: string; url: string }[] = [];
  let body = markdown.trimEnd();
  const resource = /(?:^|\r?\n[ \t]*\r?\n)\[([^\[\]\n]+)\]\((https?:\/\/[^\s()]+)\)$/;
  let match;
  while ((match = resource.exec(body)) !== null) {
    links.push({ title: match[1], url: match[2] });
    body = body.slice(0, match.index).trimEnd();
  }
  // An unfinished fenced code sample may end with text that looks like a resource.
  let fence = '';
  if (links.length > 0) {
    for (const line of body.split('\n')) {
      const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (marker && !fence) {
        fence = marker[1];
      } else if (marker && marker[1].startsWith(fence) && !marker[2].trim()) {
        fence = '';
      }
    }
  }
  return links.length && !fence ? { body, links: links.reverse() } : { body: markdown, links: [] };
}
