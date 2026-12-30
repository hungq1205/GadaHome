const FILES = ['known.js', 'similar.js', 'collector.js', 'panel.js'];
const GROUP = 'https://www.facebook.com/groups/LoziChoThueNhaPhongTroHaNoi/?sorting_setting=CHRONOLOGICAL';

// The toolbar icon shows the panel, also in tabs that were open before the extension was installed.
chrome.action.onClicked.addListener(async tab => {
  if (!/^https:\/\/www\.facebook\.com\/groups\/[^/?]+/.test(tab.url || '')) {
    await chrome.tabs.create({ url: GROUP });
    return;
  }
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: FILES });
});
