import fs from 'node:fs';
import path from 'node:path';

import JSZip from 'jszip';

export async function writeReaderSelectionEpub(filePath: string) {
  const zip = new JSZip();
  const paragraph = 'reader selection browser test content '.repeat(80);

  zip.file('mimetype', 'application/epub+zip', {compression: 'STORE'});
  zip.file('META-INF/container.xml', `
    <container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
      <rootfiles>
        <rootfile full-path="content.opf" media-type="application/oebps-package+xml"/>
      </rootfiles>
    </container>
  `);
  zip.file('content.opf', `
    <package version="3.0">
      <metadata><dc:title xmlns:dc="http://purl.org/dc/elements/1.1/">Reader Selection Browser Test</dc:title></metadata>
      <manifest>
        <item id="chapter" href="chapter.xhtml" media-type="application/xhtml+xml"/>
      </manifest>
      <spine><itemref idref="chapter"/></spine>
    </package>
  `);
  zip.file('chapter.xhtml', `
    <html xmlns="http://www.w3.org/1999/xhtml">
      <head><title>Selection Chapter</title></head>
      <body>
        <h1>Selection Chapter</h1>
        ${Array.from({length: 8}, (_value, index) => `<p>${paragraph}${index + 1}</p>`).join('')}
      </body>
    </html>
  `);
  await fs.promises.mkdir(path.dirname(filePath), {recursive: true});
  await fs.promises.writeFile(filePath, await zip.generateAsync({type: 'nodebuffer'}));
}
