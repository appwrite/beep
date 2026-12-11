import { splitResources } from '@/updates/resources';

const first = '[Announcement](https://appwrite.io/blog)';
const second = '[Setup](https://appwrite.io/docs)';

it('keeps inline links in the article and preserves resource order', () => {
  const body = 'See ' + second + ' for details.';
  expect(splitResources([body, first, second, ''].join('\r\n\r\n'))).toEqual({
    body,
    links: [
      { title: 'Announcement', url: 'https://appwrite.io/blog' },
      { title: 'Setup', url: 'https://appwrite.io/docs' },
    ],
  });
});

it.each([first + '\n\nMore prose', '~~~md\n\n' + first, '    ' + first, first + ' ' + second])(
  'leaves ordinary Markdown intact',
  (body) => expect(splitResources(body)).toEqual({ body, links: [] }),
);
