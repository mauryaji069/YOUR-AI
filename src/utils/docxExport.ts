// Client-side genuine OOXML (.docx) generator using already-installed JSZip.
// Works cleanly in both browser (Blob download) and Node (unit tests).

import JSZip from 'jszip';

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripInlineMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/==([^=]+)==/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function buildParagraphXml(line: string): string {
  const trimmed = line.trim();
  if (!trimmed) {
    return '<w:p><w:r><w:t></w:t></w:r></w:p>';
  }

  // Headings
  if (/^###\s+/.test(trimmed)) {
    const content = escapeXml(stripInlineMarkdown(trimmed.replace(/^###\s+/, '')));
    return `<w:p><w:pPr><w:pStyle w:val="Heading3"/><w:spacing w:before="140" w:after="60"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="004AC6"/></w:rPr><w:t xml:space="preserve">${content}</w:t></w:r></w:p>`;
  }
  if (/^##\s+/.test(trimmed)) {
    const content = escapeXml(stripInlineMarkdown(trimmed.replace(/^##\s+/, '')));
    return `<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:spacing w:before="200" w:after="80"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="28"/><w:color w:val="004AC6"/></w:rPr><w:t xml:space="preserve">${content}</w:t></w:r></w:p>`;
  }
  if (/^#\s+/.test(trimmed)) {
    const content = escapeXml(stripInlineMarkdown(trimmed.replace(/^#\s+/, '')));
    return `<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:spacing w:before="240" w:after="100"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="0F172A"/></w:rPr><w:t xml:space="preserve">${content}</w:t></w:r></w:p>`;
  }

  // Bullets
  if (/^[-•*]\s+/.test(trimmed)) {
    const content = escapeXml(stripInlineMarkdown(trimmed.replace(/^[-•*]\s+/, '')));
    return `<w:p><w:pPr><w:ind w:left="420" w:hanging="210"/><w:spacing w:after="60"/></w:pPr><w:r><w:rPr><w:color w:val="004AC6"/></w:rPr><w:t xml:space="preserve">•  </w:t></w:r><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${content}</w:t></w:r></w:p>`;
  }

  // Body paragraph with bold prefix support (e.g. "Definition: ...")
  const labelMatch = trimmed.match(/^([A-Za-z][A-Za-z0-9 &/()-]{1,36}):\s+(.+)$/);
  if (labelMatch) {
    const head = escapeXml(stripInlineMarkdown(labelMatch[1] + ': '));
    const tail = escapeXml(stripInlineMarkdown(labelMatch[2]));
    return `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="22"/><w:color w:val="0F172A"/></w:rPr><w:t xml:space="preserve">${head}</w:t></w:r><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${tail}</w:t></w:r></w:p>`;
  }

  const content = escapeXml(stripInlineMarkdown(trimmed));
  return `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr><w:r><w:rPr><w:sz w:val="22"/></w:rPr><w:t xml:space="preserve">${content}</w:t></w:r></w:p>`;
}

export async function buildDocxBlob(title: string, subtitle: string, bodyText: string): Promise<Blob> {
  const zip = await buildDocxZip(title, subtitle, bodyText);
  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}

export async function buildDocxZip(title: string, subtitle: string, bodyText: string): Promise<JSZip> {
  const zip = new JSZip();

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:rPr><w:b/><w:sz w:val="28"/></w:rPr></w:style>
  <w:style w:type="paragraph" w:styleId="Heading3"><w:name w:val="heading 3"/><w:rPr><w:b/><w:sz w:val="24"/></w:rPr></w:style>
</w:styles>`;

  const safeTitle = escapeXml(title || 'Your AI Study Material');
  const safeSub = escapeXml(subtitle || '');
  const bodyParas = bodyText.replace(/\r\n/g, '\n').split('\n').map(buildParagraphXml).join('\n');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    <w:p>
      <w:pPr><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="004AC6"/></w:rPr><w:t xml:space="preserve">${safeTitle}</w:t></w:r>
    </w:p>
    ${safeSub ? `<w:p><w:pPr><w:spacing w:after="160"/><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="6" w:color="DCE2F3"/></w:pBdr></w:pPr><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="64748B"/></w:rPr><w:t xml:space="preserve">${safeSub}</w:t></w:r></w:p>` : ''}
    ${bodyParas}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  zip.file('[Content_Types].xml', contentTypesXml);
  zip.file('_rels/.rels', relsXml);
  zip.file('word/_rels/document.xml.rels', docRelsXml);
  zip.file('word/styles.xml', stylesXml);
  zip.file('word/document.xml', documentXml);

  return zip;
}

export async function downloadAsDocx(title: string, subtitle: string, bodyText: string, fileName?: string) {
  const blob = await buildDocxBlob(title, subtitle, bodyText);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (fileName || title || 'study_material').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 48);
  a.href = url;
  a.download = safeName.endsWith('.docx') ? safeName : `${safeName}.docx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
