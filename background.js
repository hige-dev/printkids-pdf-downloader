// ファイル名に使えない文字を置換
function sanitizeFilename(name) {
  return name
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, '_')
    .trim();
}

// content scriptからのメッセージを受信
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'downloadPdf') {
    const folderName = sanitizeFilename(message.folderName);
    const filename = `print-kids/${folderName}/${message.filename}`;

    chrome.downloads.download({
      url: message.url,
      filename: filename,
      conflictAction: 'uniquify'
    }, (downloadId) => {
      if (chrome.runtime.lastError) {
        sendResponse({ success: false, error: chrome.runtime.lastError.message });
      } else {
        sendResponse({ success: true, downloadId: downloadId });
      }
    });

    return true; // 非同期レスポンスを有効化
  }
});
