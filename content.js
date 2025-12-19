(function() {
  'use strict';

  console.log('[PrintKids] content.js loaded');

  // ページのh1からフォルダ名を取得
  function getFolderName() {
    const h1 = document.querySelector('h1');
    if (h1) {
      return h1.textContent.trim();
    }
    // h1がなければURLの最後の部分を使用
    const pathParts = window.location.pathname.split('/').filter(p => p);
    return pathParts[pathParts.length - 1] || 'その他';
  }

  // ページ内のPDFリンクを全て取得
  function getPdfLinks() {
    const links = document.querySelectorAll('a[href$=".pdf"]');
    return Array.from(links).map(link => ({
      url: link.href,
      filename: link.href.split('/').pop()
    }));
  }

  // background scriptにダウンロード依頼
  function downloadPdf(url, filename, folderName) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({
        action: 'downloadPdf',
        url: url,
        filename: filename,
        folderName: folderName
      }, (response) => {
        resolve(response);
      });
    });
  }

  // ダウンロードを遅延実行（サーバー負荷軽減）
  async function downloadWithDelay(pdfLinks, folderName, statusEl) {
    for (let i = 0; i < pdfLinks.length; i++) {
      const pdf = pdfLinks[i];
      statusEl.textContent = `ダウンロード中: ${i + 1}/${pdfLinks.length} - ${pdf.filename}`;

      await downloadPdf(pdf.url, pdf.filename, folderName);

      // 500ms間隔でダウンロード
      if (i < pdfLinks.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    statusEl.textContent = `完了: ${pdfLinks.length}件のPDFを「${folderName}」フォルダにダウンロードしました`;
  }

  // ZIPファイルとしてまとめてダウンロード
  async function downloadAsZip(pdfLinks, folderName, statusEl) {
    const zip = new JSZip();

    for (let i = 0; i < pdfLinks.length; i++) {
      const pdf = pdfLinks[i];
      statusEl.textContent = `取得中: ${i + 1}/${pdfLinks.length} - ${pdf.filename}`;

      try {
        const response = await fetch(pdf.url);
        const blob = await response.blob();
        zip.file(pdf.filename, blob);
      } catch (error) {
        console.error(`[PrintKids] Failed to fetch ${pdf.filename}:`, error);
        statusEl.textContent = `エラー: ${pdf.filename} の取得に失敗`;
      }
    }

    statusEl.textContent = 'ZIPファイルを作成中...';

    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const zipUrl = URL.createObjectURL(zipBlob);

    const a = document.createElement('a');
    a.href = zipUrl;
    a.download = `${folderName}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(zipUrl);

    statusEl.textContent = `完了: ${pdfLinks.length}件のPDFを「${folderName}.zip」としてダウンロードしました`;
  }

  // 1つのPDFに結合してダウンロード
  async function downloadAsMergedPdf(pdfLinks, folderName, statusEl) {
    const { PDFDocument } = PDFLib;
    const mergedPdf = await PDFDocument.create();

    for (let i = 0; i < pdfLinks.length; i++) {
      const pdf = pdfLinks[i];
      statusEl.textContent = `取得中: ${i + 1}/${pdfLinks.length} - ${pdf.filename}`;

      try {
        const response = await fetch(pdf.url);
        const pdfBytes = await response.arrayBuffer();
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const pages = await mergedPdf.copyPages(pdfDoc, pdfDoc.getPageIndices());
        pages.forEach(page => mergedPdf.addPage(page));
      } catch (error) {
        console.error(`[PrintKids] Failed to merge ${pdf.filename}:`, error);
        statusEl.textContent = `エラー: ${pdf.filename} の結合に失敗`;
      }
    }

    statusEl.textContent = 'PDFを結合中...';

    const mergedPdfBytes = await mergedPdf.save();
    const blob = new Blob([mergedPdfBytes], { type: 'application/pdf' });
    const pdfUrl = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = pdfUrl;
    a.download = `${folderName}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(pdfUrl);

    statusEl.textContent = `完了: ${pdfLinks.length}件のPDFを「${folderName}.pdf」に結合しました`;
  }

  // 一括ダウンロードボタンを作成
  function createDownloadButton() {
    const pdfLinks = getPdfLinks();
    console.log('[PrintKids] Found PDF links:', pdfLinks.length, pdfLinks);

    if (pdfLinks.length === 0) {
      console.log('[PrintKids] No PDF links found, exiting');
      return; // PDFがなければ何もしない
    }

    const folderName = getFolderName();

    // コンテナ作成
    const container = document.createElement('div');
    container.id = 'pk-download-container';

    // ファイル名表示
    const folderInfo = document.createElement('div');
    folderInfo.id = 'pk-folder-info';
    folderInfo.textContent = `ZIPファイル名: ${folderName}.zip`;

    // ZIPボタン作成
    const button = document.createElement('button');
    button.id = 'pk-download-btn';
    button.textContent = `ZIPでダウンロード (${pdfLinks.length}件)`;

    // PDF結合ボタン作成
    const mergeBtn = document.createElement('button');
    mergeBtn.id = 'pk-merge-btn';
    mergeBtn.textContent = `1つのPDFに結合 (${pdfLinks.length}件)`;

    // ステータス表示エリア
    const status = document.createElement('div');
    status.id = 'pk-download-status';

    // チェックボックスリスト
    const listContainer = document.createElement('div');
    listContainer.id = 'pk-pdf-list';
    listContainer.style.display = 'none';

    const toggleBtn = document.createElement('button');
    toggleBtn.id = 'pk-toggle-list';
    toggleBtn.textContent = '選択してダウンロード';

    pdfLinks.forEach((pdf, idx) => {
      const item = document.createElement('label');
      item.className = 'pk-pdf-item';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = true;
      checkbox.dataset.index = idx;

      item.appendChild(checkbox);
      item.appendChild(document.createTextNode(' ' + pdf.filename));
      listContainer.appendChild(item);
    });

    // 選択したものだけダウンロード
    const downloadSelectedBtn = document.createElement('button');
    downloadSelectedBtn.id = 'pk-download-selected';
    downloadSelectedBtn.textContent = '選択したPDFをダウンロード';
    downloadSelectedBtn.style.display = 'none';
    listContainer.appendChild(downloadSelectedBtn);

    container.appendChild(folderInfo);
    container.appendChild(button);
    container.appendChild(mergeBtn);
    container.appendChild(toggleBtn);
    container.appendChild(status);
    container.appendChild(listContainer);

    // #topic-wrapの直前に挿入
    const topicWrap = document.getElementById('topic-wrap');
    if (topicWrap) {
      topicWrap.parentNode.insertBefore(container, topicWrap);
    } else {
      // fallback: .entry-contentなどに挿入
      const mainContent = document.querySelector('.entry-content') ||
                          document.querySelector('main') ||
                          document.querySelector('article') ||
                          document.body.firstElementChild;

      if (mainContent) {
        mainContent.insertBefore(container, mainContent.firstChild);
      } else {
        document.body.insertBefore(container, document.body.firstChild);
      }
    }

    // ZIPダウンロードボタンのイベント
    button.addEventListener('click', () => {
      if (confirm(`${pdfLinks.length}件のPDFを「${folderName}.zip」としてダウンロードします。よろしいですか？`)) {
        downloadAsZip(pdfLinks, folderName, status);
      }
    });

    // PDF結合ボタンのイベント
    mergeBtn.addEventListener('click', () => {
      if (confirm(`${pdfLinks.length}件のPDFを1つの「${folderName}.pdf」に結合してダウンロードします。よろしいですか？`)) {
        downloadAsMergedPdf(pdfLinks, folderName, status);
      }
    });

    // リスト表示トグル
    toggleBtn.addEventListener('click', () => {
      const isHidden = listContainer.style.display === 'none';
      listContainer.style.display = isHidden ? 'block' : 'none';
      downloadSelectedBtn.style.display = isHidden ? 'block' : 'none';
    });

    // 選択ダウンロード
    downloadSelectedBtn.addEventListener('click', () => {
      const checkboxes = listContainer.querySelectorAll('input[type="checkbox"]:checked');
      const selectedLinks = Array.from(checkboxes).map(cb => pdfLinks[parseInt(cb.dataset.index)]);

      if (selectedLinks.length === 0) {
        alert('PDFを選択してください');
        return;
      }

      if (confirm(`${selectedLinks.length}件のPDFを「${folderName}」フォルダにダウンロードします。よろしいですか？`)) {
        downloadWithDelay(selectedLinks, folderName, status);
      }
    });
  }

  // ページ読み込み完了後に実行
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createDownloadButton);
  } else {
    createDownloadButton();
  }
})();
