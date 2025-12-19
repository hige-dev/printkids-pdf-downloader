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

    // フォルダ名表示
    const folderInfo = document.createElement('div');
    folderInfo.id = 'pk-folder-info';
    folderInfo.textContent = `保存先: print-kids/${folderName}/`;

    // ボタン作成
    const button = document.createElement('button');
    button.id = 'pk-download-btn';
    button.textContent = `PDFを一括ダウンロード (${pdfLinks.length}件)`;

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

    // 一括ダウンロードボタンのイベント
    button.addEventListener('click', () => {
      if (confirm(`${pdfLinks.length}件のPDFを「${folderName}」フォルダにダウンロードします。よろしいですか？`)) {
        downloadWithDelay(pdfLinks, folderName, status);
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
