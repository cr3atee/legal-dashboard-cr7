let initialized = false;

function setReportStatus(message, isError = false) {
  const node = document.querySelector('[data-reports-status]');
  if (node) {
    node.textContent = message;
    node.classList.toggle('error', isError);
    node.hidden = false;
  } else if (isError) {
    window.alert(message);
  }
}

function escapeXml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function getPeriod(root) {
  const quarter = root.querySelector('[data-reports-quarter] option:checked')?.textContent?.trim()
    || root.querySelector('[data-reports-quarter]')?.value
    || '';
  const year = root.querySelector('[data-reports-year]')?.value || '';
  return [quarter, year].filter(Boolean).join(' ');
}

function getVisibleTableRows(root) {
  return [...root.querySelectorAll('[data-reports-structure-rows] tr')]
    .map(tr => [...tr.querySelectorAll('td')].map(td => td.textContent.trim()))
    .filter(cells => cells.length >= 5 && !cells.join(' ').includes('Нет данных'))
    .map(cells => ({
      category: cells[0],
      subject: cells[1],
      count: cells[2],
      share: cells[3],
      period: cells[4]
    }));
}

function getVisibleChartRows(root, kind = 'structure') {
  const selector = kind === 'dispute-result'
    ? '[data-reports-dispute-result-chart] .reports-dispute-result-bar'
    : '[data-reports-structure-chart] .reports-column-bar';
  return [...root.querySelectorAll(selector)]
    .map(button => {
      const labelNode = button.querySelector(kind === 'dispute-result' ? '.reports-dispute-result-name' : '.reports-column-bar-label');
      const valueNode = button.querySelector('b');
      const mergedLabel = labelNode?.textContent?.trim() || '';
      const storedValueText = button.dataset.chartValue || '';
      const mergedValueMatch = kind === 'structure'
        ? mergedLabel.match(/\s+[—-]\s+(\d+(?:[.,]\d+)?)\s*(?:\([^)]*\))?\s*$/)
        : null;
      const valueText = valueNode?.textContent?.trim() || storedValueText || mergedValueMatch?.[1] || '0';
      const category = kind === 'structure' && !valueNode && mergedValueMatch
        ? mergedLabel.slice(0, mergedValueMatch.index).trim()
        : mergedLabel;
      return {
        category,
        valueText,
        value: Number((valueText.match(/\d+(?:[.,]\d+)?/)?.[0] || '0').replace(',', '.')) || 0,
        color: getComputedStyle(button).getPropertyValue(kind === 'dispute-result' ? '--dispute-result-color' : '--category-color').trim() || '#2f67e8'
      };
    })
    .filter(row => row.category);
}

function buildWordDocumentXml(period, kind, chartRows, tableRows) {
  const title = kind === 'dispute-result' ? 'Отчёт по результату спора' : 'Структура судебных дел по категориям и предмету спора';
  const chartName = kind === 'dispute-result' ? 'Диаграмма результатов спора' : 'Диаграмма структуры судебных дел';
  const tableHeader = kind === 'dispute-result'
    ? ['Результат спора', 'Количество', 'Доля', 'Период']
    : ['Категория', 'Предмет спора', 'Количество', 'Доля', 'Период'];
  const rows = kind === 'dispute-result'
    ? chartRows.map(row => [row.category, row.valueText, formatShare(row.value, chartRows), period])
    : tableRows.map(row => [row.category, row.subject, row.count, row.share, row.period || period]);
  const tableXml = [tableHeader, ...rows].map(row => `<w:tr>${row.map(wordCell).join('')}</w:tr>`).join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart">
  <w:body>
    ${wordParagraph(title, true)}
    ${wordParagraph(period)}
    <w:p>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="6300000" cy="3780000"/>
            <wp:docPr id="1" name="${escapeXml(chartName)}"/>
            <a:graphic>
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
                <c:chart r:id="rIdChart"/>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>
    <w:tbl>
      <w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="999999"/><w:left w:val="single" w:sz="4" w:space="0" w:color="999999"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="999999"/><w:right w:val="single" w:sz="4" w:space="0" w:color="999999"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="999999"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="999999"/></w:tblBorders></w:tblPr>
      ${tableXml || `<w:tr>${tableHeader.map(wordCell).join('')}</w:tr>`}
    </w:tbl>
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="850" w:bottom="1134" w:left="850" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>
  </w:body>
</w:document>`;
}

function buildWordChartXml(rows, kind) {
  const title = kind === 'dispute-result' ? 'Отчёт по результату спора' : 'Структура судебных дел по категориям';
  const categories = rows.length ? rows.map(row => row.category) : ['Нет данных'];
  const values = rows.length ? rows.map(row => row.value) : [0];
  const colors = rows.length ? rows.map(row => normalizeColor(row.color)) : ['D9E2F3'];
  const max = Math.max(...values, 1);
  const points = rows.map((row, index) => `<c:dPt><c:idx val="${index}"/><c:spPr><a:solidFill><a:srgbClr val="${colors[index]}"/></a:solidFill><a:ln><a:solidFill><a:srgbClr val="${colors[index]}"/></a:solidFill></a:ln></c:spPr></c:dPt>`).join('');
  const visibleSeries = `<c:cat><c:strRef><c:f>Sheet1!$A$2:$A$${values.length + 1}</c:f>${buildSharedStringCache(categories)}</c:strRef></c:cat>
        <c:val><c:numRef><c:f>Sheet1!$B$2:$B$${values.length + 1}</c:f>${buildNumberCache(values)}</c:numRef></c:val>`;

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:date1904 val="0"/><c:lang val="ru-RU"/><c:roundedCorners val="0"/>
  <c:chart><c:autoTitleDeleted val="0"/><c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="ru-RU" sz="1400" b="1"/><a:t>${escapeXml(title)}</a:t></a:r></a:p></c:rich></c:tx><c:layout/><c:overlay val="0"/></c:title>
    <c:plotArea><c:layout/><c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="1"/><c:ser><c:idx val="0"/><c:order val="0"/>${points}${visibleSeries}<c:shape val="box"/></c:ser><c:dLbls><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="0"/></c:dLbls><c:gapWidth val="80"/><c:overlap val="0"/><c:axId val="-2100000000"/><c:axId val="-2100000001"/></c:barChart>
      <c:catAx><c:axId val="-2100000000"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="-2100000001"/><c:crosses val="autoZero"/><c:crossBetween val="midCat"/></c:catAx>
      <c:valAx><c:axId val="-2100000001"/><c:scaling><c:orientation val="minMax"/><c:max val="${max}"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines/><c:numFmt formatCode="0" sourceLinked="1"/><c:majorTickMark val="out"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="-2100000000"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>
    </c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/><c:showDLblsOverMax val="0"/></c:chart>
  <c:externalData r:id="rId1"><c:autoUpdate val="0"/></c:externalData>
</c:chartSpace>`;
}

function buildWorkbookXml() {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><x:workbook xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><x:sheets><x:sheet name="Sheet1" sheetId="1" r:id="rId1"/></x:sheets></x:workbook>`;
}

function buildWorksheetXml(rows) {
  const sheetRows = rows.length ? rows : [{ category: 'Нет данных', value: 0 }];
  const cells = sheetRows.map((row, index) => `<x:row r="${index + 2}"><x:c r="A${index + 2}" t="inlineStr"><x:is><x:t>${escapeXml(row.category)}</x:t></x:is></x:c><x:c r="B${index + 2}"><x:v>${row.value}</x:v></x:c></x:row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><x:worksheet xmlns:x="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><x:dimension ref="A1:B${sheetRows.length + 1}"/><x:sheetData><x:row r="1"><x:c r="A1" t="inlineStr"><x:is><x:t>Категория</x:t></x:is></x:c><x:c r="B1" t="inlineStr"><x:is><x:t>Количество</x:t></x:is></x:c></x:row>${cells}</x:sheetData></x:worksheet>`;
}

function buildSharedStringCache(values) {
  return `<c:strCache><c:ptCount val="${values.length}"/>${values.map((value, index) => `<c:pt idx="${index}"><c:v>${escapeXml(value)}</c:v></c:pt>`).join('')}</c:strCache>`;
}

function buildNumberCache(values) {
  return `<c:numCache><c:formatCode>0</c:formatCode><c:ptCount val="${values.length}"/>${values.map((value, index) => `<c:pt idx="${index}"><c:v>${value}</c:v></c:pt>`).join('')}</c:numCache>`;
}

function formatShare(value, rows) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return `${total ? (value / total * 100).toLocaleString('ru-RU', { maximumFractionDigits: 1 }) : '0'}%`;
}

function normalizeColor(value) {
  const match = String(value || '').trim().match(/^#?([0-9a-f]{6})$/i);
  return match ? match[1].toUpperCase() : '2F67E8';
}

function wordParagraph(text, bold = false) {
  return `<w:p><w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p>`;
}

function wordCell(text) {
  return `<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr><w:p><w:r><w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r></w:p></w:tc>`;
}

function createDocxPackage(documentXml, chartXml, workbookXml, worksheetXml) {
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/charts/chart1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/><Override PartName="/word/embeddings/Microsoft_Excel_Sheet1.xlsx" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`],
    ['word/document.xml', documentXml],
    ['word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdChart" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="charts/chart1.xml"/></Relationships>`],
    ['word/charts/chart1.xml', chartXml],
    ['word/charts/_rels/chart1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/package" Target="../embeddings/Microsoft_Excel_Sheet1.xlsx"/></Relationships>`],
    ['word/embeddings/Microsoft_Excel_Sheet1.xlsx', createXlsxPackage(workbookXml, worksheetXml)],
  ];
  return new Blob([createZipArchive(files)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}

function createXlsxPackage(workbookXml, worksheetXml) {
  return createZipArchive([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', workbookXml],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', worksheetXml],
  ]);
}

function createZipArchive(files) {
  const encoder = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  files.forEach(([name, content]) => {
    const nameBytes = encoder.encode(name);
    const data = content instanceof Uint8Array ? content : encoder.encode(String(content));
    const crc = crc32(data);
    const local = zipLocalHeader(nameBytes, data, crc);
    localParts.push(local, data);
    centralParts.push(zipCentralHeader(nameBytes, data, crc, offset));
    offset += local.length + data.length;
  });
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  return concatUint8([...localParts, ...centralParts, zipEndRecord(files.length, centralSize, offset)]);
}

function zipLocalHeader(nameBytes, data, crc) {
  const out = new Uint8Array(30 + nameBytes.length); const view = new DataView(out.buffer);
  view.setUint32(0, 0x04034b50, true); view.setUint16(4, 20, true); view.setUint16(6, 0x800, true); view.setUint32(14, crc, true);
  view.setUint32(18, data.length, true); view.setUint32(22, data.length, true); view.setUint16(26, nameBytes.length, true); out.set(nameBytes, 30); return out;
}

function zipCentralHeader(nameBytes, data, crc, offset) {
  const out = new Uint8Array(46 + nameBytes.length); const view = new DataView(out.buffer);
  view.setUint32(0, 0x02014b50, true); view.setUint16(4, 20, true); view.setUint16(6, 20, true); view.setUint16(8, 0x800, true); view.setUint32(16, crc, true);
  view.setUint32(20, data.length, true); view.setUint32(24, data.length, true); view.setUint16(28, nameBytes.length, true); view.setUint32(42, offset, true); out.set(nameBytes, 46); return out;
}

function zipEndRecord(fileCount, centralSize, centralOffset) {
  const out = new Uint8Array(22); const view = new DataView(out.buffer);
  view.setUint32(0, 0x06054b50, true); view.setUint16(8, fileCount, true); view.setUint16(10, fileCount, true); view.setUint32(12, centralSize, true); view.setUint32(16, centralOffset, true); return out;
}

function concatUint8(parts) {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let offset = 0;
  parts.forEach(part => { result.set(part, offset); offset += part.length; }); return result;
}

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function downloadBlob(blob, period, kind) {
  const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url;
  const prefix = kind === 'dispute-result' ? 'otchet-po-rezultatu-spora' : 'struktura-sudebnyh-del';
  link.download = `${prefix}-${String(period || 'otchet').replace(/[^a-zа-я0-9]+/gi, '-').replace(/^-|-$/g, '')}.docx`;
  document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function exportWord(root, button) {
  const originalText = button.textContent;
  const kind = button.dataset.reportsCopy === 'dispute-result' ? 'dispute-result' : 'structure';
  button.disabled = true; button.textContent = 'Формирование…';
  try {
    const rows = getVisibleTableRows(root); const chartRows = getVisibleChartRows(root, kind);
    if (!chartRows.length) throw new Error('На экране нет данных для выгрузки');
    const period = getPeriod(root);
    const blob = createDocxPackage(
      buildWordDocumentXml(period, kind, chartRows, rows),
      buildWordChartXml(chartRows, kind),
      buildWorkbookXml(),
      buildWorksheetXml(chartRows),
    );
    downloadBlob(blob, period, kind);
    setReportStatus('DOCX с редактируемой диаграммой Word сформирован'); button.textContent = 'Word создан';
  } catch (error) {
    setReportStatus(`Не удалось создать Word: ${error?.message || 'неизвестная ошибка'}`, true); button.textContent = 'Ошибка';
  } finally {
    setTimeout(() => { button.disabled = false; button.textContent = originalText; }, 1400);
  }
}

export function initReportChartClipboard() {
  if (initialized) return;
  initialized = true;
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-reports-copy]'); if (!button) return;
    const root = button.closest('[data-reports-root]'); if (!root) return;
    event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation(); void exportWord(root, button);
  }, true);
}